const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer);

// Serve static files
app.use(express.static(__dirname));

// Game constants
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;
const PADDLE_WIDTH = 10;
const PADDLE_HEIGHT = 100;
const BALL_SIZE = 10;
const PADDLE_SPEED = 5;
const INITIAL_BALL_SPEED = 5;
const BALL_SPEED_INCREMENT = 0.1;
const SERVER_TICK_RATE = 1000 / 30; // 30Hz

// Room management
const rooms = new Map();
const MAX_ROOMS = 10;

class GameRoom {
  constructor(roomId, hostName) {
    this.roomId = roomId;
    this.players = [];
    this.gameState = null;
    this.gameLoop = null;
    this.playAgainVotes = {};
  }

  addPlayer(socketId, name) {
    if (this.players.length >= 2) return false;
    
    const player = {
      socketId,
      name,
      side: this.players.length === 0 ? 'left' : 'right',
      y: CANVAS_HEIGHT / 2 - PADDLE_HEIGHT / 2,
      moveDirection: 0
    };
    
    this.players.push(player);
    
    if (this.players.length === 2) {
      this.startGame();
    }
    
    return true;
  }

  removePlayer(socketId) {
    this.players = this.players.filter(p => p.socketId !== socketId);
    if (this.gameLoop) {
      clearInterval(this.gameLoop);
      this.gameLoop = null;
    }
  }

  startGame() {
    this.gameState = {
      ball: {
        x: CANVAS_WIDTH / 2 - BALL_SIZE / 2,
        y: CANVAS_HEIGHT / 2 - BALL_SIZE / 2,
        dx: INITIAL_BALL_SPEED * (Math.random() > 0.5 ? 1 : -1),
        dy: INITIAL_BALL_SPEED * (Math.random() * 2 - 1),
        speed: INITIAL_BALL_SPEED
      },
      paddles: {
        left: { y: CANVAS_HEIGHT / 2 - PADDLE_HEIGHT / 2 },
        right: { y: CANVAS_HEIGHT / 2 - PADDLE_HEIGHT / 2 }
      },
      gameOver: false,
      winner: null
    };

    this.gameLoop = setInterval(() => this.update(), SERVER_TICK_RATE);
  }

  update() {
    try {
      if (this.gameState.gameOver) return;
      if (!this.gameState || !this.gameState.ball) {
        console.error('Invalid game state');
        return;
      }

    // Update paddle positions
    this.players.forEach(player => {
      if (player.moveDirection !== 0) {
        player.y += player.moveDirection * PADDLE_SPEED;
        player.y = Math.max(0, Math.min(CANVAS_HEIGHT - PADDLE_HEIGHT, player.y));
        
        if (player.side === 'left') {
          this.gameState.paddles.left.y = player.y;
        } else {
          this.gameState.paddles.right.y = player.y;
        }
      }
    });

    // Update ball position
    this.gameState.ball.x += this.gameState.ball.dx;
    this.gameState.ball.y += this.gameState.ball.dy;

    // Ball collision with top/bottom walls
    if (this.gameState.ball.y <= 0 || this.gameState.ball.y >= CANVAS_HEIGHT - BALL_SIZE) {
      this.gameState.ball.dy *= -1;
      this.gameState.ball.y = Math.max(0, Math.min(CANVAS_HEIGHT - BALL_SIZE, this.gameState.ball.y));
    }

    // Ball collision with paddles
    const leftPaddle = this.gameState.paddles.left;
    const rightPaddle = this.gameState.paddles.right;

    // Left paddle collision
    if (this.gameState.ball.x <= PADDLE_WIDTH &&
        this.gameState.ball.y + BALL_SIZE >= leftPaddle.y &&
        this.gameState.ball.y <= leftPaddle.y + PADDLE_HEIGHT) {
      this.gameState.ball.dx = Math.abs(this.gameState.ball.dx);
      this.gameState.ball.speed += BALL_SPEED_INCREMENT;
      
      // Adjust angle based on where ball hits paddle
      const hitPos = (this.gameState.ball.y - leftPaddle.y) / PADDLE_HEIGHT;
      this.gameState.ball.dy = (hitPos - 0.5) * this.gameState.ball.speed * 2;
      this.gameState.ball.dx = Math.sqrt(this.gameState.ball.speed ** 2 - this.gameState.ball.dy ** 2);
    }

    // Right paddle collision
    if (this.gameState.ball.x + BALL_SIZE >= CANVAS_WIDTH - PADDLE_WIDTH &&
        this.gameState.ball.y + BALL_SIZE >= rightPaddle.y &&
        this.gameState.ball.y <= rightPaddle.y + PADDLE_HEIGHT) {
      this.gameState.ball.dx = -Math.abs(this.gameState.ball.dx);
      this.gameState.ball.speed += BALL_SPEED_INCREMENT;
      
      const hitPos = (this.gameState.ball.y - rightPaddle.y) / PADDLE_HEIGHT;
      this.gameState.ball.dy = (hitPos - 0.5) * this.gameState.ball.speed * 2;
      this.gameState.ball.dx = -Math.sqrt(this.gameState.ball.speed ** 2 - this.gameState.ball.dy ** 2);
    }

    // Check for scoring (ball goes off screen)
    if (this.gameState.ball.x < 0) {
      // Left player missed
      this.endGame('right');
    } else if (this.gameState.ball.x > CANVAS_WIDTH) {
      // Right player missed
      this.endGame('left');
    }

    // Broadcast game state to players
    this.broadcast('gameStateUpdate', {
      ball: this.gameState.ball,
      paddles: this.gameState.paddles,
      players: this.players.map(p => ({ name: p.name, side: p.side }))
    });
    } catch (error) {
      console.error('Error updating game:', error);
      this.gameState.gameOver = true;
      if (this.gameLoop) {
        clearInterval(this.gameLoop);
        this.gameLoop = null;
      }
    }
  }

  endGame(winningSide) {
    this.gameState.gameOver = true;
    clearInterval(this.gameLoop);
    this.gameLoop = null;

    const winner = this.players.find(p => p.side === winningSide);
    const loser = this.players.find(p => p.side !== winningSide);

    this.broadcast('gameOver', {
      winnerName: winner.name,
      loserName: loser.name
    });

    this.playAgainVotes = {};
  }

  broadcast(event, data) {
    this.players.forEach(player => {
      io.to(player.socketId).emit(event, data);
    });
  }

  handlePlayAgain(socketId, response) {
    this.playAgainVotes[socketId] = response;

    if (Object.keys(this.playAgainVotes).length === 2) {
      const allAgree = Object.values(this.playAgainVotes).every(v => v === true);
      
      if (allAgree) {
        // Reset game
        this.playAgainVotes = {};
        this.startGame();
        this.broadcast('gameRestarted', {});
      } else {
        // End room
        this.broadcast('roomExpired', { reason: 'Player declined rematch' });
        return false; // Signal to remove room
      }
    }
    return true;
  }
}

// Generate random room ID
function generateRoomId() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

// Validate player name
function validatePlayerName(name) {
  if (!name || typeof name !== 'string') return false;
  const trimmed = name.trim();
  if (trimmed.length < 2 || trimmed.length > 15) return false;
  // Allow letters, numbers, spaces, and basic punctuation
  return /^[a-zA-Z0-9\s_-]+$/.test(trimmed);
}

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
  
  // Handle socket errors
  socket.on('error', (error) => {
    console.error('Socket error:', socket.id, error);
  });

  socket.on('createRoom', ({ name }) => {
    try {
      if (!name) {
        socket.emit('error', { message: 'Name is required' });
        return;
      }
      
      if (!validatePlayerName(name)) {
        socket.emit('error', { message: 'Name contains invalid characters or is invalid length (2-15 chars)' });
        return;
      }

      if (rooms.size >= MAX_ROOMS) {
        socket.emit('error', { message: 'Maximum rooms reached. Please try again later.' });
        return;
      }

      let roomId;
      let attempts = 0;
      do {
        roomId = generateRoomId();
        attempts++;
        if (attempts > 100) {
          throw new Error('Failed to generate unique room ID');
        }
      } while (rooms.has(roomId));

      const room = new GameRoom(roomId, name);
      if (!room.addPlayer(socket.id, name.trim())) {
        throw new Error('Failed to add player to room');
      }
      rooms.set(roomId, room);

      socket.join(roomId);
      socket.roomId = roomId;

      socket.emit('roomCreated', { roomId });
      socket.emit('roomData', {
        players: room.players.map(p => ({ name: p.name, side: p.side })),
        waiting: room.players.length < 2
      });

      console.log(`Room ${roomId} created by ${name}`);
    } catch (error) {
      console.error('Error creating room:', error);
      socket.emit('error', { message: 'Failed to create room. Please try again.' });
    }
  });

  socket.on('joinRoom', ({ roomId, name }) => {
    try {
      if (!roomId || !name) {
        socket.emit('error', { message: 'Room ID and name are required' });
        return;
      }
      
      if (!validatePlayerName(name)) {
        socket.emit('error', { message: 'Name contains invalid characters or is invalid length (2-15 chars)' });
        return;
      }

      const room = rooms.get(roomId);
      
      if (!room) {
        socket.emit('error', { message: 'Room not found' });
        return;
      }

      if (room.players.length >= 2) {
        socket.emit('error', { message: 'Room is full' });
        return;
      }

      const added = room.addPlayer(socket.id, name.trim());
      
      if (added) {
        socket.join(roomId);
        socket.roomId = roomId;

        // Notify both players
        room.broadcast('roomData', {
          players: room.players.map(p => ({ name: p.name, side: p.side })),
          waiting: false
        });

        room.broadcast('playerJoined', { name: name.trim() });
        
        console.log(`${name} joined room ${roomId}`);
      } else {
        socket.emit('error', { message: 'Failed to join room' });
      }
    } catch (error) {
      console.error('Error joining room:', error);
      socket.emit('error', { message: 'Failed to join room. Please try again.' });
    }
  });

  socket.on('playerMove', (direction) => {
    try {
      const roomId = socket.roomId;
      if (!roomId) return;

      const room = rooms.get(roomId);
      if (!room) return;

      const player = room.players.find(p => p.socketId === socket.id);
      if (player) {
        // Validate direction
        if (direction !== -1 && direction !== 0 && direction !== 1) {
          console.error('Invalid move direction:', direction);
          return;
        }
        player.moveDirection = direction; // -1 (up), 0 (stop), 1 (down)
      }
    } catch (error) {
      console.error('Error processing player move:', error);
    }
  });

  socket.on('playAgainResponse', (response) => {
    const roomId = socket.roomId;
    if (!roomId) return;

    const room = rooms.get(roomId);
    if (!room) return;

    const shouldKeepRoom = room.handlePlayAgain(socket.id, response);
    
    if (!shouldKeepRoom) {
      rooms.delete(roomId);
      console.log(`Room ${roomId} expired after play-again vote`);
    }
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);

    const roomId = socket.roomId;
    if (roomId) {
      const room = rooms.get(roomId);
      if (room) {
        const disconnectedPlayer = room.players.find(p => p.socketId === socket.id);
        const opponentName = disconnectedPlayer ? disconnectedPlayer.name : 'Opponent';
        
        room.broadcast('opponentDisconnected', { name: opponentName });
        room.broadcast('roomExpired', { reason: `${opponentName} disconnected` });
        
        rooms.delete(roomId);
        console.log(`Room ${roomId} expired due to disconnect`);
      }
    }
  });
});

const PORT = process.env.PORT || 3000;

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Network access: http://192.168.0.104:${PORT}`);
});
