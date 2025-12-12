# PONG - Multiplayer Browser Game

A modern take on the classic Pong game featuring single-player mode with AI and real-time online multiplayer. Built with Node.js, Socket.IO, and HTML5 Canvas with a sleek hacker-inspired black and green terminal theme.

![Pong Game](https://img.shields.io/badge/Status-Ready-success)
![Node.js](https://img.shields.io/badge/Node.js-v16+-green)
![Socket.IO](https://img.shields.io/badge/Socket.IO-v4.6-blue)

## 🎮 Features

### Game Modes
- **Single Player**: Play against an intelligent AI opponent with adaptive difficulty
- **Online Multiplayer**: Create or join rooms with unique room codes to play with friends

### Gameplay
- Classic Pong mechanics with modern physics
- Ball speed increases progressively during gameplay
- Instant game over on miss (no scoring system)
- Smooth 60 FPS gameplay with 30Hz server tick rate

### User Experience
- **Hacker Theme**: Minimalist black and green terminal-inspired design
- **Cross-Platform**: Desktop (keyboard) and mobile (touch) support
- **Keyboard Navigation**: Full keyboard navigation through all menus
- **Responsive Design**: Adapts to any screen size
- **Room System**: Easy-to-share 6-character room codes
- **Play Again**: Quick rematch option after each game

### Controls
#### Desktop
- `↑` / `↓` Arrow Keys - Move paddle up/down
- `Enter` - Select/Confirm
- `Esc` - Back/Exit game
- Arrow keys or `Tab` - Navigate menus

#### Mobile/Touch Devices
- On-screen ▲/▼ buttons for paddle control
- Touch buttons for all menu interactions

## 🚀 Quick Start

### Prerequisites
- Node.js (v16 or higher)
- npm (comes with Node.js)

### Installation

1. Clone or download this repository:
```bash
git clone <repository-url>
cd pong
```

2. Install dependencies:
```bash
npm install
```

3. Start the server:
```bash
npm start
```

4. Open your browser and navigate to:
```
http://localhost:3000
```

### Network Play (LAN/WiFi)

To play with others on your local network:

1. Find your local IP address:
```bash
# On macOS/Linux
ipconfig getifaddr en0
# or
ifconfig
```

2. Share your IP with others on the same network:
```
http://YOUR_IP_ADDRESS:3000
```

Example: `http://192.168.0.104:3000`

## 📖 How to Play

### Single Player Mode
1. Select **Single Player** from the main menu
2. Press any arrow key to start the game
3. Keep the ball from passing your paddle
4. The AI gets progressively better as the ball speeds up!

### Multiplayer Mode

#### Creating a Room
1. Select **Create Multiplayer Room**
2. Enter your player name (2-15 characters)
3. Share the generated room code with a friend
4. Wait for them to join
5. Game starts automatically when both players are ready

#### Joining a Room
1. Select **Join Room**
2. Enter the room code provided by your friend
3. Enter your player name
4. Game starts immediately

### Keyboard Shortcuts
- `Enter` - Select highlighted option / Play again (Yes)
- `Esc` - Go back / Exit game / Play again (No)
- `↑` `↓` `←` `→` - Navigate menu options

## 🛠️ Technology Stack

- **Backend**: Node.js, Express, Socket.IO
- **Frontend**: Vanilla JavaScript, HTML5 Canvas, CSS3
- **Real-time Communication**: WebSocket (Socket.IO)
- **Game Loop**: RequestAnimationFrame (client), setInterval (server)

## 📁 Project Structure

```
pong/
├── server.js           # Node.js server with Socket.IO and game logic
├── client.js           # Client-side game engine and UI logic
├── index.html          # Main HTML structure
├── style.css           # Hacker theme styling
├── package.json        # Dependencies and scripts
└── README.md          # This file
```

## 🎨 Customization

### Adjust Game Speed
Edit `client.js`:
```javascript
const INITIAL_BALL_SPEED = 6.25;      // Starting speed
const BALL_SPEED_INCREMENT = 0.1875;   // Speed increase per hit
const PADDLE_SPEED = 7;                // How fast paddles move
```

### Adjust AI Difficulty
Edit `client.js`:
```javascript
const AI_REACTION_DELAY = 16;  // Lower = faster AI (in milliseconds)
const AI_ERROR_MARGIN = 5;     // Lower = more accurate AI (in pixels)
```

### Change Theme Colors
Edit `style.css` and replace:
- `#0f0` (green) with your preferred color
- `#000` (black) for background

## 🌐 Deployment

### Free Hosting Options

**Recommended: Render.com**
1. Push code to GitHub
2. Create account on [Render](https://render.com)
3. Create new Web Service
4. Connect GitHub repository
5. Set build command: `npm install`
6. Set start command: `npm start`
7. Deploy!

**Alternative Options:**
- [Railway.app](https://railway.app) - $5/month free credit
- [Fly.io](https://fly.io) - Free tier available
- [Glitch.com](https://glitch.com) - Completely free

### Environment Variables
The server uses `PORT` environment variable (defaults to 3000):
```javascript
const PORT = process.env.PORT || 3000;
```

## 🐛 Troubleshooting

**Port Already in Use**
```bash
# Kill process on port 3000
lsof -ti:3000 | xargs kill -9
```

**Connection Issues**
- Ensure firewall allows port 3000
- Both players must be on same network for LAN play
- Check that server is running before connecting

**Canvas Not Working**
- Use a modern browser (Chrome, Firefox, Safari, Edge)
- Enable JavaScript in browser settings

## 🔧 Development

### Run in Development Mode
```bash
npm start
```

### Server Configuration
- Max rooms: 10 simultaneous games
- Room ID length: 6 characters
- Server tick rate: 30Hz (30 updates/second)
- Client render rate: 60 FPS

## 📝 Game Rules

1. Ball starts in the center when player moves
2. Ball bounces off top and bottom walls
3. Ball bounces off paddles
4. Missing the ball = instant game loss
5. Ball speed increases with each paddle hit
6. No scoring system - winner takes all!

## 🤝 Contributing

Feel free to fork this project and submit pull requests for:
- Bug fixes
- New features
- UI improvements
- Performance optimizations

## 📄 License

MIT License - Feel free to use this project for learning or commercial purposes.

## 👨‍💻 Author

Created as a modern implementation of the classic Pong game with focus on real-time multiplayer functionality and clean, responsive design.

---

**Enjoy the game! 🎮**

For issues or questions, please open an issue on the repository.
