# VoltPilot v3.6.49 - Enhanced OCPP Charging Station Management System

A comprehensive **Charging Station Management System** based on **OCPP 1.6** and inspired by [CitrineOS Core](https://github.com/citrineos/citrineos-core) architecture.

## 🚀 Features

### ✅ **Implemented Features**

- **🔌 OCPP 1.6 Compliance** - Full Open Charge Point Protocol 1.6 support
- **🗄️ PostgreSQL Database** - Persistent storage for all OCPP data
- **🐳 Docker Support** - Complete containerization with Docker Compose
- **📊 Real-time Dashboard** - Live monitoring of charging stations
- **🔧 Smart Charging** - Advanced timeline with drag-and-drop scheduling
- **🌐 WebSocket Communication** - Real-time OCPP message handling
- **📱 Virtual Charger Support** - Integration with Solidstudio virtual chargers
- **🔒 Security Ready** - Authentication and encryption framework
- **📈 Monitoring** - Prometheus and Grafana integration

### 🏗️ **Architecture**

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   Backend       │    │   Database      │
│   (React/Vite)  │◄──►│   (Node.js)     │◄──►│   (PostgreSQL)  │
│   Port: 5173    │    │   Port: 3001    │    │   Port: 5432    │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │
         │                       │
         ▼                       ▼
┌─────────────────┐    ┌─────────────────┐
│   Nginx         │    │   OCPP WS       │
│   (Reverse      │    │   Port: 3002    │
│    Proxy)       │    │                 │
└─────────────────┘    └─────────────────┘
```

## 🛠️ **Quick Start**

### Option 1: Docker Compose (Recommended)

```bash
# Clone the repository
git clone <repository-url>
cd voltpilot-v3.6.49

# Start all services
docker-compose up -d

# Check status
docker-compose ps
```

### Option 2: Manual Setup

```bash
# 1. Setup Database
./setup-database.sh

# 2. Start Backend
cd backend
npm install
npm start

# 3. Start Frontend (in new terminal)
cd frontend
npm install
npm run dev
```

## 📊 **Services & Ports**

| Service | Port | Description |
|---------|------|-------------|
| Frontend | 5173 | React development server |
| Backend API | 3001 | Node.js REST API |
| OCPP WebSocket | 3002 | OCPP 1.6 WebSocket server |
| PostgreSQL | 5432 | Database server |
| Redis | 6379 | Cache and session store |
| Nginx | 80/443 | Reverse proxy |
| Prometheus | 9090 | Metrics collection |
| Grafana | 3000 | Monitoring dashboards |

## 🔌 **OCPP Integration**

### Virtual Charger Setup

1. **Download Solidstudio Virtual Charger**
   ```bash
   git clone https://github.com/Solidstudio/ocpp-virtual-charge-point.git
   cd ocpp-virtual-charge-point
   npm install
   ```

2. **Configure Environment**
   ```bash
   # Create .env.cp001
   WS_URL=ws://localhost:3002/ocpp
   CP_ID=CP001
   PASSWORD=
   ADMIN_PORT=9999
   ```

3. **Start Virtual Charger**
   ```bash
   npx tsx src/vcp.ts --env .env.cp001
   ```

### OCPP Commands

The system supports all OCPP 1.6 Core Profile commands:

- `BootNotification` - Charger registration
- `StatusNotification` - Connector status updates
- `MeterValues` - Energy consumption data
- `StartTransaction` - Begin charging session
- `StopTransaction` - End charging session
- `RemoteStartTransaction` - Remote start charging
- `RemoteStopTransaction` - Remote stop charging
- `SetChargingProfile` - Smart charging profiles
- `ClearChargingProfile` - Remove charging profiles
- `ChangeConfiguration` - Update charger settings
- `GetConfiguration` - Retrieve charger settings
- `Reset` - Hard/Soft reset chargers
- `UnlockConnector` - Unlock physical connectors

## 🗄️ **Database Schema**

The system uses PostgreSQL with the following key tables:

- **chargers** - Charging station information
- **connectors** - Individual connector status
- **transactions** - Charging session data
- **meter_values** - Energy consumption readings
- **charging_profiles** - Smart charging schedules
- **ocpp_messages** - Complete OCPP message log
- **sites** - Charging site locations

## 🔧 **API Endpoints**

### Dashboard
- `GET /api/dashboard/summary` - Dashboard KPIs and metrics
- `GET /api/sites` - Charging site information
- `GET /api/sessions` - Historical charging sessions

### OCPP Management
- `POST /api/ocpp/remotestarttransaction` - Start charging session
- `POST /api/ocpp/remotestoptransaction` - Stop charging session
- `POST /api/ocpp/setchargingprofile` - Set smart charging profile
- `POST /api/ocpp/clearchargingprofile` - Clear charging profile
- `POST /api/ocpp/changeconfiguration` - Update charger config
- `GET /api/ocpp/chargers` - List all chargers

### VDV 463 (Bus Integration)
- `GET /api/vdv463/charging-requests` - Bus charging requests
- `GET /api/vdv463/process-control` - Process control status

## 🐳 **Docker Services**

The Docker Compose setup includes:

- **postgres** - PostgreSQL database with automatic schema initialization
- **redis** - Redis for caching and session management
- **backend** - Node.js API server with OCPP support
- **frontend** - React development server
- **nginx** - Reverse proxy and load balancer
- **prometheus** - Metrics collection
- **grafana** - Monitoring dashboards

## 🔒 **Security Features**

- **JWT Authentication** - Secure API access
- **HTTPS Support** - Encrypted communication
- **Database Encryption** - Sensitive data protection
- **Input Validation** - SQL injection prevention
- **Rate Limiting** - API abuse protection

## 📈 **Monitoring & Observability**

- **Prometheus Metrics** - System performance monitoring
- **Grafana Dashboards** - Visual monitoring interface
- **Structured Logging** - Winston-based logging
- **Health Checks** - Service availability monitoring
- **OCPP Message Logging** - Complete audit trail

## 🚀 **Production Deployment**

### Environment Variables

```bash
# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=voltpilot
DB_USER=postgres
DB_PASSWORD=your-secure-password

# Security
JWT_SECRET=your-super-secret-jwt-key
ENCRYPTION_KEY=your-32-character-encryption-key

# OCPP
OCPP_VERSION=1.6
OCPP_HEARTBEAT_INTERVAL=300
```

### Scaling

- **Horizontal Scaling** - Multiple backend instances
- **Database Clustering** - PostgreSQL replication
- **Load Balancing** - Nginx load balancer
- **Caching** - Redis cluster for session management

## 🧪 **Testing**

### Unit Tests
```bash
cd backend
npm test
```

### Integration Tests
```bash
cd backend
npm run test:integration
```

### OCPP Testing
```bash
# Start virtual charger
cd ocpp-virtual-charge-point
npx tsx src/vcp.ts --env .env.cp001

# Test OCPP commands
curl -X POST http://localhost:3001/api/ocpp/remotestarttransaction \
  -H "Content-Type: application/json" \
  -d '{"chargerId":"CP001","connectorId":1,"idTag":"TEST_USER"}'
```

## 📚 **Documentation**

- [API Documentation](docs/api.md)
- [OCPP Implementation](docs/ocpp.md)
- [Database Schema](docs/database.md)
- [Deployment Guide](docs/deployment.md)
- [Security Guide](docs/security.md)

## 🤝 **Contributing**

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## 📄 **License**

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 **Acknowledgments**

- [CitrineOS Core](https://github.com/citrineos/citrineos-core) - Architecture inspiration
- [Solidstudio](https://github.com/Solidstudio/ocpp-virtual-charge-point) - Virtual charger implementation
- [Open Charge Alliance](https://www.openchargealliance.org/) - OCPP specification

## 📞 **Support**

For support and questions:
- Create an issue on GitHub
- Check the documentation
- Review the troubleshooting guide

---

**VoltPilot v3.6.49** - Professional OCPP Charging Station Management System 🚀