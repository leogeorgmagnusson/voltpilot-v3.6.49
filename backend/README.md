# WATTR Backend

A robust OCPP (Open Charge Point Protocol) charging station simulator backend built with Node.js and Express.

## 🚀 Features

- **OCPP 1.6-J & 2.0.1 Support**: Full compliance with OCPP standards
- **Real-time Simulator**: Dynamic charging session simulation
- **WebSocket Support**: Real-time communication via Socket.IO
- **RESTful API**: Comprehensive API endpoints for all operations
- **Security**: Helmet, CORS, rate limiting, and security headers
- **Monitoring**: Health checks and system status endpoints
- **Graceful Shutdown**: Proper cleanup on server termination

## 📋 Prerequisites

- Node.js >= 18.0.0
- npm >= 9.0.0

## 🛠️ Installation

1. Clone the repository
2. Navigate to the backend directory:
   ```bash
   cd backend
   ```

3. Install dependencies:
   ```bash
   npm install
   ```

## 🚀 Running the Application

### Development Mode
```bash
npm run dev
```

### Development with Auto-reload
```bash
npm run dev:watch
```

### Production Mode
```bash
npm start
```

### Debug Mode
```bash
npm run dev:debug
```

## 🔧 Configuration

The backend can be configured using environment variables:

- `PORT`: Server port (default: 3000)
- `HOST`: Server host (default: localhost)
- `NODE_ENV`: Environment (development/production)

## 📡 API Endpoints

### Health & Status
- `GET /api/health` - Health check
- `GET /api/system/info` - System information

### Simulator Control
- `GET /api/simulator/status` - Get simulator status
- `POST /api/simulator/start` - Start simulator
- `POST /api/simulator/stop` - Stop simulator
- `POST /api/simulator/pause` - Pause simulator
- `POST /api/simulator/resume` - Resume simulator
- `POST /api/simulator/reset` - Reset simulator

### Sessions
- `GET /api/sessions` - Get all sessions
- `POST /api/simulator/session/start` - Start charging session
- `POST /api/simulator/session/stop` - Stop charging session

### Dashboard
- `GET /api/dashboard/summary` - Dashboard summary data

## 🔌 OCPP Features

- **Boot Notification**: Automatic station registration
- **Heartbeat**: Regular status updates
- **Transaction Management**: Start/stop charging sessions
- **Meter Values**: Real-time power consumption data
- **Status Notifications**: Connector status updates

## 🛡️ Security Features

- **Helmet**: Security headers
- **CORS**: Cross-origin resource sharing
- **Rate Limiting**: API request throttling
- **Input Validation**: Request data validation
- **Security Headers**: XSS protection, content type options

## 📊 Monitoring

- **Health Checks**: `/api/health` endpoint
- **System Metrics**: Memory usage, uptime, platform info
- **Simulator Status**: Real-time simulator state
- **Request Logging**: Morgan HTTP request logging

## 🧪 Testing

```bash
npm test
```

## 📝 Logging

The application uses Morgan for HTTP request logging and console logging for development.

## 🚨 Error Handling

- Comprehensive error handling for all endpoints
- Graceful server shutdown
- Port conflict resolution
- Detailed error messages

## 🔄 Development

### Code Quality
- ESLint for code linting
- Prettier for code formatting

### Scripts
- `npm run lint` - Run ESLint
- `npm run format` - Format code with Prettier
- `npm run health` - Check API health
- `npm run logs` - View application logs

## 📁 Project Structure

```
backend/
├── server.js          # Main server file
├── package.json       # Dependencies and scripts
├── README.md          # This file
└── logs/              # Application logs (if enabled)
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and linting
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details

## 🆘 Support

For support and questions, please open an issue on GitHub or contact the development team.
