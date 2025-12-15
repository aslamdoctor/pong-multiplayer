// Game constants
const CANVAS_WIDTH = 800;
const CANVAS_HEIGHT = 600;
const PADDLE_WIDTH = 8;
const PADDLE_HEIGHT = 100;
const BALL_SIZE = 16;
const PADDLE_SPEED = 7;
const INITIAL_BALL_SPEED = 3;
const BALL_SPEED_INCREMENT = 0.05;
const AI_REACTION_DELAY = 16; // ms (60fps reaction)
const AI_ERROR_MARGIN = 5; // pixels (very accurate)

// Game state
let gameMode = null; // 'single' or 'multi'
let socket = null;
let currentRoomId = null;
let playerName = null;
let playerSide = null; // 'left' or 'right'

// Canvas and context
const canvas = document.getElementById('gameCanvas');
let ctx;
try {
  ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to get canvas context');
  }
} catch (error) {
  console.error('Canvas initialization error:', error);
  alert('Your browser does not support the canvas element. Please use a modern browser.');
}

// Game objects (single player)
let singlePlayerGame = {
  leftPaddle: { y: CANVAS_HEIGHT / 2 - PADDLE_HEIGHT / 2 },
  rightPaddle: { y: CANVAS_HEIGHT / 2 - PADDLE_HEIGHT / 2 },
  ball: {
    x: CANVAS_WIDTH / 2 - BALL_SIZE / 2,
    y: CANVAS_HEIGHT / 2 - BALL_SIZE / 2,
    dx: INITIAL_BALL_SPEED,
    dy: INITIAL_BALL_SPEED,
    speed: INITIAL_BALL_SPEED
  },
  keys: {},
  gameOver: false,
  animationId: null,
  lastAIUpdate: 0,
  ballStarted: false
};

// Multiplayer game state
let multiPlayerGame = {
  ball: null,
  paddles: null,
  players: [],
  myPaddleY: CANVAS_HEIGHT / 2 - PADDLE_HEIGHT / 2,
  moveDirection: 0
};

// Mobile detection
const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

// UI Elements
const screens = {
  menu: document.getElementById('menu'),
  nameScreen: document.getElementById('nameScreen'),
  joinRoomScreen: document.getElementById('joinRoomScreen'),
  lobby: document.getElementById('lobby'),
  gameScreen: document.getElementById('gameScreen'),
  gameOverScreen: document.getElementById('gameOverScreen')
};

// Show mobile controls only on mobile
if (isMobile) {
  document.getElementById('mobileControls').style.display = 'flex';
}

// Screen management
function showScreen(screenName) {
  Object.values(screens).forEach(screen => screen.classList.remove('active'));
  screens[screenName].classList.add('active');
}

// Menu buttons
document.getElementById('singlePlayerBtn').addEventListener('click', () => {
  gameMode = 'single';
  startSinglePlayerGame();
});

document.getElementById('multiplayerBtn').addEventListener('click', () => {
  showScreen('nameScreen');
  document.getElementById('nameScreenTitle').textContent = 'Enter Your Name';
  document.getElementById('playerNameInput').value = '';
  document.getElementById('nameError').textContent = '';
});

document.getElementById('joinRoomBtn').addEventListener('click', () => {
  showScreen('joinRoomScreen');
  document.getElementById('roomIdInput').value = '';
  document.getElementById('joinPlayerNameInput').value = '';
  document.getElementById('joinError').textContent = '';
});

document.getElementById('nameBackBtn').addEventListener('click', () => {
  showScreen('menu');
});

document.getElementById('joinBackBtn').addEventListener('click', () => {
  showScreen('menu');
});

document.getElementById('lobbyBackBtn').addEventListener('click', () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
  showScreen('menu');
});

// Name submission
document.getElementById('nameSubmitBtn').addEventListener('click', () => {
  const name = document.getElementById('playerNameInput').value.trim();
  
  if (!validateName(name)) {
    document.getElementById('nameError').textContent = 'Name must be 2-15 characters (letters, numbers, spaces, - and _ only)';
    return;
  }
  
  playerName = name;
  gameMode = 'multi';
  initializeMultiplayer();
  createRoom();
});

// Join room submission
document.getElementById('joinSubmitBtn').addEventListener('click', () => {
  const roomId = document.getElementById('roomIdInput').value.trim().toUpperCase();
  const name = document.getElementById('joinPlayerNameInput').value.trim();
  
  if (!validateName(name)) {
    document.getElementById('joinError').textContent = 'Name must be 2-15 characters (letters, numbers, spaces, - and _ only)';
    return;
  }
  
  if (!roomId || roomId.length !== 6) {
    document.getElementById('joinError').textContent = 'Please enter a valid 6-character room code';
    return;
  }
  
  playerName = name;
  gameMode = 'multi';
  initializeMultiplayer();
  joinRoom(roomId);
});

// Play again buttons
document.getElementById('playAgainYes').addEventListener('click', () => {
  if (gameMode === 'multi' && socket) {
    socket.emit('playAgainResponse', true);
    document.getElementById('playAgainSection').style.display = 'none';
    document.getElementById('gameOverMessage').textContent = 'Waiting for opponent...';
  } else {
    // Single player restart
    startSinglePlayerGame();
  }
});

document.getElementById('playAgainNo').addEventListener('click', () => {
  if (gameMode === 'multi' && socket) {
    socket.emit('playAgainResponse', false);
    socket.disconnect();
    socket = null;
  }
  showScreen('menu');
});

document.getElementById('gameOverMenuBtn').addEventListener('click', () => {
  showScreen('menu');
});

// Name validation
function validateName(name) {
  if (!name || name.length < 2 || name.length > 15) return false;
  return /^[a-zA-Z0-9\s_-]+$/.test(name);
}

// ===== SINGLE PLAYER GAME =====

function startSinglePlayerGame() {
  showScreen('gameScreen');
  document.getElementById('leftPlayerName').textContent = 'You';
  document.getElementById('rightPlayerName').textContent = 'AI';
  
  // Reset game state
  singlePlayerGame = {
    leftPaddle: { y: CANVAS_HEIGHT / 2 - PADDLE_HEIGHT / 2 },
    rightPaddle: { y: CANVAS_HEIGHT / 2 - PADDLE_HEIGHT / 2 },
    ball: {
      x: CANVAS_WIDTH / 2 - BALL_SIZE / 2,
      y: CANVAS_HEIGHT / 2 - BALL_SIZE / 2,
      dx: INITIAL_BALL_SPEED * (Math.random() > 0.5 ? 1 : -1),
      dy: INITIAL_BALL_SPEED * (Math.random() * 2 - 1),
      speed: INITIAL_BALL_SPEED
    },
    keys: {},
    gameOver: false,
    animationId: null,
    lastAIUpdate: 0,
    ballStarted: false
  };
  
  setupControls();
  singlePlayerGameLoop();
}

function setupControls() {
  // Keyboard controls
  document.addEventListener('keydown', (e) => {
    if (gameMode === 'single') {
      singlePlayerGame.keys[e.key] = true;
    }
  });
  
  document.addEventListener('keyup', (e) => {
    if (gameMode === 'single') {
      singlePlayerGame.keys[e.key] = false;
    }
  });
  
  // Mobile controls
  const upBtn = document.getElementById('upBtn');
  const downBtn = document.getElementById('downBtn');
  
  upBtn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (gameMode === 'single') {
      singlePlayerGame.keys['ArrowUp'] = true;
    } else if (gameMode === 'multi') {
      multiPlayerGame.moveDirection = -1;
      socket.emit('playerMove', -1);
    }
  });
  
  upBtn.addEventListener('touchend', (e) => {
    e.preventDefault();
    if (gameMode === 'single') {
      singlePlayerGame.keys['ArrowUp'] = false;
    } else if (gameMode === 'multi') {
      multiPlayerGame.moveDirection = 0;
      socket.emit('playerMove', 0);
    }
  });
  
  downBtn.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (gameMode === 'single') {
      singlePlayerGame.keys['ArrowDown'] = true;
    } else if (gameMode === 'multi') {
      multiPlayerGame.moveDirection = 1;
      socket.emit('playerMove', 1);
    }
  });
  
  downBtn.addEventListener('touchend', (e) => {
    e.preventDefault();
    if (gameMode === 'single') {
      singlePlayerGame.keys['ArrowDown'] = false;
    } else if (gameMode === 'multi') {
      multiPlayerGame.moveDirection = 0;
      socket.emit('playerMove', 0);
    }
  });

  // Desktop controls for multiplayer
  document.addEventListener('keydown', (e) => {
    if (gameMode === 'multi' && socket) {
      if (e.key === 'ArrowUp') {
        multiPlayerGame.moveDirection = -1;
        socket.emit('playerMove', -1);
      } else if (e.key === 'ArrowDown') {
        multiPlayerGame.moveDirection = 1;
        socket.emit('playerMove', 1);
      }
    }
  });

  document.addEventListener('keyup', (e) => {
    if (gameMode === 'multi' && socket) {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        multiPlayerGame.moveDirection = 0;
        socket.emit('playerMove', 0);
      }
    }
  });
}

function singlePlayerGameLoop() {
  try {
    if (singlePlayerGame.gameOver) return;
    
    // Update player paddle
  let playerMoved = false;
  if (singlePlayerGame.keys['ArrowUp']) {
    singlePlayerGame.leftPaddle.y -= PADDLE_SPEED;
    playerMoved = true;
  }
  if (singlePlayerGame.keys['ArrowDown']) {
    singlePlayerGame.leftPaddle.y += PADDLE_SPEED;
    playerMoved = true;
  }
  
  // Start ball on first player movement
  if (playerMoved && !singlePlayerGame.ballStarted) {
    singlePlayerGame.ballStarted = true;
  }
  
  // Clamp player paddle
  singlePlayerGame.leftPaddle.y = Math.max(0, Math.min(CANVAS_HEIGHT - PADDLE_HEIGHT, singlePlayerGame.leftPaddle.y));
  
  // AI paddle update with reaction delay (only when ball is moving towards AI)
  const now = Date.now();
  if (now - singlePlayerGame.lastAIUpdate > AI_REACTION_DELAY && singlePlayerGame.ballStarted) {
    // Only react when ball is moving towards AI (right side)
    if (singlePlayerGame.ball.dx > 0) {
      const ballCenterY = singlePlayerGame.ball.y + BALL_SIZE / 2;
      const paddleCenterY = singlePlayerGame.rightPaddle.y + PADDLE_HEIGHT / 2;
      const targetY = ballCenterY + (Math.random() - 0.5) * AI_ERROR_MARGIN;
      
      if (targetY < paddleCenterY - 3) {
        singlePlayerGame.rightPaddle.y -= PADDLE_SPEED * 1.4; // Much faster
      } else if (targetY > paddleCenterY + 3) {
        singlePlayerGame.rightPaddle.y += PADDLE_SPEED * 1.4;
      }
    } else {
      // Return to center when ball is moving away
      const centerY = CANVAS_HEIGHT / 2 - PADDLE_HEIGHT / 2;
      const paddleCenterY = singlePlayerGame.rightPaddle.y + PADDLE_HEIGHT / 2;
      const canvasCenter = CANVAS_HEIGHT / 2;
      
      if (paddleCenterY < canvasCenter - 10) {
        singlePlayerGame.rightPaddle.y += PADDLE_SPEED * 0.7;
      } else if (paddleCenterY > canvasCenter + 10) {
        singlePlayerGame.rightPaddle.y -= PADDLE_SPEED * 0.7;
      }
    }
    
    singlePlayerGame.lastAIUpdate = now;
  }
  
  // Clamp AI paddle
  singlePlayerGame.rightPaddle.y = Math.max(0, Math.min(CANVAS_HEIGHT - PADDLE_HEIGHT, singlePlayerGame.rightPaddle.y));
  
  // Update ball only if game has started
  if (singlePlayerGame.ballStarted) {
    singlePlayerGame.ball.x += singlePlayerGame.ball.dx;
    singlePlayerGame.ball.y += singlePlayerGame.ball.dy;
  }
  
  // Ball collision with top/bottom (only if ball has started)
  if (singlePlayerGame.ballStarted && (singlePlayerGame.ball.y <= 0 || singlePlayerGame.ball.y >= CANVAS_HEIGHT - BALL_SIZE)) {
    singlePlayerGame.ball.dy *= -1;
    singlePlayerGame.ball.y = Math.max(0, Math.min(CANVAS_HEIGHT - BALL_SIZE, singlePlayerGame.ball.y));
  }
  
  // Ball collision with left paddle (only if ball has started)
  if (singlePlayerGame.ballStarted && singlePlayerGame.ball.dx < 0 && singlePlayerGame.ball.x <= PADDLE_WIDTH) {
    // Check if ball is within paddle height
    if (singlePlayerGame.ball.y + BALL_SIZE >= singlePlayerGame.leftPaddle.y &&
        singlePlayerGame.ball.y <= singlePlayerGame.leftPaddle.y + PADDLE_HEIGHT) {
      // Ball hit the paddle
      singlePlayerGame.ball.dx = Math.abs(singlePlayerGame.ball.dx);
      singlePlayerGame.ball.speed += BALL_SPEED_INCREMENT;
      singlePlayerGame.ball.x = PADDLE_WIDTH; // Prevent ball from getting stuck
      
      const hitPos = (singlePlayerGame.ball.y - singlePlayerGame.leftPaddle.y) / PADDLE_HEIGHT;
      singlePlayerGame.ball.dy = (hitPos - 0.5) * singlePlayerGame.ball.speed * 2;
      singlePlayerGame.ball.dx = Math.sqrt(singlePlayerGame.ball.speed ** 2 - singlePlayerGame.ball.dy ** 2);
    } else if (singlePlayerGame.ball.x + BALL_SIZE < PADDLE_WIDTH) {
      // Ball missed the paddle
      endSinglePlayerGame('AI');
      return;
    }
  }
  
  // Ball collision with right paddle (only if ball has started)
  if (singlePlayerGame.ballStarted && singlePlayerGame.ball.dx > 0 && singlePlayerGame.ball.x + BALL_SIZE >= CANVAS_WIDTH - PADDLE_WIDTH) {
    // Check if ball is within paddle height
    if (singlePlayerGame.ball.y + BALL_SIZE >= singlePlayerGame.rightPaddle.y &&
        singlePlayerGame.ball.y <= singlePlayerGame.rightPaddle.y + PADDLE_HEIGHT) {
      // Ball hit the paddle
      singlePlayerGame.ball.dx = -Math.abs(singlePlayerGame.ball.dx);
      singlePlayerGame.ball.speed += BALL_SPEED_INCREMENT;
      singlePlayerGame.ball.x = CANVAS_WIDTH - PADDLE_WIDTH - BALL_SIZE; // Prevent ball from getting stuck
      
      const hitPos = (singlePlayerGame.ball.y - singlePlayerGame.rightPaddle.y) / PADDLE_HEIGHT;
      singlePlayerGame.ball.dy = (hitPos - 0.5) * singlePlayerGame.ball.speed * 2;
      singlePlayerGame.ball.dx = -Math.sqrt(singlePlayerGame.ball.speed ** 2 - singlePlayerGame.ball.dy ** 2);
    } else if (singlePlayerGame.ball.x > CANVAS_WIDTH - PADDLE_WIDTH) {
      // Ball missed the paddle
      endSinglePlayerGame('You');
      return;
    }
  }
  
  // Render
  renderSinglePlayer();
  
  singlePlayerGame.animationId = requestAnimationFrame(singlePlayerGameLoop);
  } catch (error) {
    console.error('Error in game loop:', error);
    // Don't interfere with intentional game over
    if (!singlePlayerGame.gameOver) {
      singlePlayerGame.gameOver = true;
      if (singlePlayerGame.animationId) {
        cancelAnimationFrame(singlePlayerGame.animationId);
      }
      alert('An error occurred during gameplay. Returning to menu.');
      showScreen('menu');
    }
  }
}

function renderSinglePlayer() {
  // Clear canvas
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  
  // Draw center line
  ctx.strokeStyle = '#333';
  ctx.setLineDash([10, 10]);
  ctx.beginPath();
  ctx.moveTo(CANVAS_WIDTH / 2, 0);
  ctx.lineTo(CANVAS_WIDTH / 2, CANVAS_HEIGHT);
  ctx.stroke();
  ctx.setLineDash([]);
  
  // Draw "Press Arrow Key to Start" message if ball hasn't started
  if (!singlePlayerGame.ballStarted) {
    ctx.fillStyle = '#0f0';
    ctx.font = '24px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Press Arrow Key to Start', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 50);
  }
  
  // Draw paddles
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, singlePlayerGame.leftPaddle.y, PADDLE_WIDTH, PADDLE_HEIGHT);
  ctx.fillRect(CANVAS_WIDTH - PADDLE_WIDTH, singlePlayerGame.rightPaddle.y, PADDLE_WIDTH, PADDLE_HEIGHT);
  
  // Draw ball (circular)
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(singlePlayerGame.ball.x + BALL_SIZE / 2, singlePlayerGame.ball.y + BALL_SIZE / 2, BALL_SIZE / 2, 0, Math.PI * 2);
  ctx.fill();
}

function endSinglePlayerGame(winner) {
  try {
    singlePlayerGame.gameOver = true;
    if (singlePlayerGame.animationId) {
      cancelAnimationFrame(singlePlayerGame.animationId);
      singlePlayerGame.animationId = null;
    }
    
    // Clear any existing game state
    singlePlayerGame.keys = {};
    
    showScreen('gameOverScreen');
    document.getElementById('gameOverTitle').textContent = 'Game Over';
    
    if (winner === 'You') {
      document.getElementById('gameOverMessage').textContent = 'You Win! 🎉';
    } else {
      document.getElementById('gameOverMessage').textContent = 'AI Wins!';
    }
    
    document.getElementById('playAgainSection').style.display = 'block';
    document.getElementById('gameOverMenuBtn').style.display = 'none';
  } catch (error) {
    console.error('Error ending single player game:', error);
    showScreen('menu');
  }
}

// ===== MULTIPLAYER GAME =====

function initializeMultiplayer() {
  try {
    socket = io({
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      timeout: 10000
    });
  } catch (error) {
    console.error('Failed to initialize socket:', error);
    alert('Failed to connect to server. Please refresh and try again.');
    showScreen('menu');
    return;
  }
  
  socket.on('connect_error', (error) => {
    console.error('Connection error:', error);
    alert('Connection error. Please check your internet connection.');
    showScreen('menu');
  });
  
  socket.on('disconnect', (reason) => {
    console.log('Disconnected:', reason);
    if (reason === 'io server disconnect') {
      // Server disconnected, try to reconnect
      socket.connect();
    }
  });
  
  socket.on('reconnect_failed', () => {
    alert('Failed to reconnect to server. Please refresh the page.');
    showScreen('menu');
  });
  
  socket.on('roomCreated', (data) => {
    currentRoomId = data.roomId;
    document.getElementById('roomCode').textContent = data.roomId;
    showScreen('lobby');
    document.getElementById('playerNameDisplay').textContent = `Your name: ${playerName}`;
  });
  
  socket.on('roomData', (data) => {
    try {
      if (!data || !data.players) {
        throw new Error('Invalid room data received');
      }
      if (data.waiting) {
        showScreen('lobby');
      } else {
        // Game starting
        multiPlayerGame.players = data.players;
        const myPlayer = data.players.find(p => p.name === playerName);
        if (myPlayer) {
          playerSide = myPlayer.side;
        } else {
          throw new Error('Player not found in room');
        }
        showScreen('gameScreen');
        updatePlayerNames(data.players);
      }
    } catch (error) {
      console.error('Error processing room data:', error);
      alert('Error joining room. Please try again.');
      showScreen('menu');
    }
  });
  
  socket.on('playerJoined', (data) => {
    document.getElementById('lobbyStatus').textContent = `${data.name} joined! Starting game...`;
  });
  
  socket.on('gameStateUpdate', (data) => {
    try {
      if (!data || !data.ball || !data.paddles) {
        console.error('Invalid game state data');
        return;
      }
      multiPlayerGame.ball = data.ball;
      multiPlayerGame.paddles = data.paddles;
      multiPlayerGame.players = data.players;
      renderMultiplayer();
    } catch (error) {
      console.error('Error updating game state:', error);
    }
  });
  
  socket.on('gameOver', (data) => {
    try {
      if (!data || !data.winnerName || !data.loserName) {
        throw new Error('Invalid game over data');
      }
      showScreen('gameOverScreen');
      document.getElementById('gameOverTitle').textContent = 'Game Over';
      
      if (data.winnerName === playerName) {
        document.getElementById('gameOverMessage').textContent = `You Win! 🎉\n${data.loserName} missed the ball.`;
      } else {
        document.getElementById('gameOverMessage').textContent = `${data.winnerName} Wins!\nYou missed the ball.`;
      }
      
      document.getElementById('playAgainSection').style.display = 'block';
    } catch (error) {
      console.error('Error processing game over:', error);
      showScreen('menu');
    }
  });
  
  socket.on('gameRestarted', () => {
    showScreen('gameScreen');
  });
  
  socket.on('opponentDisconnected', (data) => {
    showScreen('gameOverScreen');
    document.getElementById('gameOverTitle').textContent = 'Opponent Disconnected';
    document.getElementById('gameOverMessage').textContent = `${data.name} has left the game.`;
    document.getElementById('playAgainSection').style.display = 'none';
    document.getElementById('gameOverMenuBtn').style.display = 'block';
  });
  
  socket.on('roomExpired', (data) => {
    showScreen('gameOverScreen');
    document.getElementById('gameOverTitle').textContent = 'Room Closed';
    document.getElementById('gameOverMessage').textContent = data.reason || 'The room has been closed.';
    document.getElementById('playAgainSection').style.display = 'none';
    document.getElementById('gameOverMenuBtn').style.display = 'block';
  });
  
  socket.on('error', (data) => {
    alert(data.message);
    showScreen('menu');
  });
}

function createRoom() {
  socket.emit('createRoom', { name: playerName });
}

function joinRoom(roomId) {
  socket.emit('joinRoom', { roomId, name: playerName });
}

function updatePlayerNames(players) {
  const leftPlayer = players.find(p => p.side === 'left');
  const rightPlayer = players.find(p => p.side === 'right');
  
  document.getElementById('leftPlayerName').textContent = leftPlayer ? leftPlayer.name : 'Player 1';
  document.getElementById('rightPlayerName').textContent = rightPlayer ? rightPlayer.name : 'Player 2';
}

function renderMultiplayer() {
  try {
    if (!multiPlayerGame.ball || !multiPlayerGame.paddles) return;
    if (!ctx) {
      console.error('Canvas context not available');
      return;
    }
    
    // Clear canvas
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  
  // Draw center line
  ctx.strokeStyle = '#333';
  ctx.setLineDash([10, 10]);
  ctx.beginPath();
  ctx.moveTo(CANVAS_WIDTH / 2, 0);
  ctx.lineTo(CANVAS_WIDTH / 2, CANVAS_HEIGHT);
  ctx.stroke();
  ctx.setLineDash([]);
  
  // Draw paddles
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, multiPlayerGame.paddles.left.y, PADDLE_WIDTH, PADDLE_HEIGHT);
  ctx.fillRect(CANVAS_WIDTH - PADDLE_WIDTH, multiPlayerGame.paddles.right.y, PADDLE_WIDTH, PADDLE_HEIGHT);
  
  // Draw ball (circular)
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(multiPlayerGame.ball.x + BALL_SIZE / 2, multiPlayerGame.ball.y + BALL_SIZE / 2, BALL_SIZE / 2, 0, Math.PI * 2);
  ctx.fill();
  } catch (error) {
    console.error('Error rendering multiplayer game:', error);
  }
}

// Keyboard navigation system
let currentMenuIndex = 0;
let currentMenuButtons = [];

function updateMenuButtons() {
  // Find all visible menu buttons in the active screen
  const activeScreen = document.querySelector('.screen.active');
  if (!activeScreen) return;
  
  currentMenuButtons = Array.from(activeScreen.querySelectorAll('button:not([style*="display: none"])'));
  
  // Remove previous highlights
  document.querySelectorAll('.menu-btn.keyboard-selected').forEach(btn => {
    btn.classList.remove('keyboard-selected');
  });
  
  // Highlight first button if available
  if (currentMenuButtons.length > 0) {
    currentMenuIndex = 0;
    currentMenuButtons[0].classList.add('keyboard-selected');
  }
}

function navigateMenu(direction) {
  if (currentMenuButtons.length === 0) return;
  
  // Remove current highlight
  currentMenuButtons[currentMenuIndex].classList.remove('keyboard-selected');
  
  // Update index
  currentMenuIndex += direction;
  if (currentMenuIndex < 0) currentMenuIndex = currentMenuButtons.length - 1;
  if (currentMenuIndex >= currentMenuButtons.length) currentMenuIndex = 0;
  
  // Add new highlight
  currentMenuButtons[currentMenuIndex].classList.add('keyboard-selected');
}

function selectCurrentMenuItem() {
  if (currentMenuButtons.length > 0) {
    currentMenuButtons[currentMenuIndex].click();
  }
}

// Global keyboard handler
document.addEventListener('keydown', (e) => {
  const activeScreen = document.querySelector('.screen.active');
  if (!activeScreen) return;
  
  // Don't handle if user is typing in an input
  if (e.target.tagName === 'INPUT') {
    // But allow Enter to submit forms
    if (e.key === 'Enter') {
      e.preventDefault();
      const submitBtn = activeScreen.querySelector('button[id*="Submit"]');
      if (submitBtn) submitBtn.click();
    }
    return;
  }
  
  // In-game controls
  if (screens.gameScreen.classList.contains('active')) {
    if (gameMode === 'single' && !singlePlayerGame.gameOver) {
      if (e.key === 'Escape') {
        e.preventDefault();
        // Pause single player game
        singlePlayerGame.gameOver = true;
        if (singlePlayerGame.animationId) {
          cancelAnimationFrame(singlePlayerGame.animationId);
        }
        showScreen('menu');
        return;
      }
      return;
    }
    if (gameMode === 'multi' && e.key === 'Escape') {
      e.preventDefault();
      // Return to menu in multiplayer
      if (socket) {
        socket.disconnect();
        socket = null;
      }
      showScreen('menu');
      return;
    }
  }
  
  // Menu navigation
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    const direction = (e.key === 'ArrowDown' || e.key === 'ArrowRight') ? 1 : -1;
    navigateMenu(direction);
  } else if (e.key === 'Enter') {
    e.preventDefault();
    selectCurrentMenuItem();
  } else if (e.key === 'Escape') {
    e.preventDefault();
    // Go back or select "No" option
    const noBtn = activeScreen.querySelector('#playAgainNo, #nameBackBtn, #joinBackBtn, #lobbyBackBtn, #gameOverMenuBtn');
    if (noBtn && noBtn.style.display !== 'none') {
      noBtn.click();
    }
  }
});

// Update menu buttons when screen changes
const observer = new MutationObserver(() => {
  updateMenuButtons();
});

Object.values(screens).forEach(screen => {
  observer.observe(screen, { attributes: true, attributeFilter: ['class'] });
});

// Initialize controls on load
setupControls();
updateMenuButtons();
