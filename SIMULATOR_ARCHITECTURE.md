# VoltPilot OCPP Simulator Architecture

## 🎯 Separerad Arkitektur (Rekommenderad)

Denna setup följer OCPP best practices genom att hålla simulators **helt separerade** från din CSMS:

```
┌─────────────────┐    WebSocket     ┌─────────────────┐
│   Din CSMS      │ ◄──────────────► │   VCP Simulator │
│   (Backend)     │   ws://:3002/ocpp │   (Separate)    │
│   Port 3001     │                  │   Port: N/A     │
└─────────────────┘                  └─────────────────┘
```

## 🚀 Tre Sätt att Köra Simulators

### 1. **Endast Simulators** (Rekommenderat för utveckling)
```bash
# Starta din CSMS först
npm run backend

# Sedan starta simulators separat
npm run vcp:start
```

### 2. **Allt tillsammans** (För enkel testning)
```bash
npm run start
```

### 3. **Manuell start** (För avancerad kontroll)
```bash
npm run simulators:5  # Starta 5 simulators
```

## 📁 Filstruktur

```
voltpilot-v3.6.49/
├── backend/                    # Din CSMS (OCPP Server)
├── frontend/                   # Din UI
├── ocpp-virtual-charge-point/  # Solidstudio VCP (OCPP Client)
├── docker-compose.vcp-only.yml # Bara simulators
├── docker-compose.simulator.yml # Allt tillsammans
└── scripts/start-simulators.sh # Manuell start
```

## 🔌 Simulator Konfiguration

### OCPP 2.0.1 Simulators
- **SIM-001** till **SIM-005**: OCPP 2.0.1
- **URL**: `ws://localhost:3002/ocpp/SIM-XXX`
- **Features**: Security Profile 3, SetVariables, ChargingProfiles

### OCPP 1.6 Simulators  
- **LEGACY-001**, **LEGACY-002**: OCPP 1.6
- **URL**: `ws://localhost:3002/ocpp/LEGACY-XXX`
- **Features**: Bakåtkompatibilitet, RemoteStartTransaction

## 🎮 Kommandon

```bash
# Starta endast simulators (din CSMS måste köra separat)
npm run vcp:start

# Stoppa simulators
npm run vcp:stop

# Visa simulator-loggar
npm run vcp:logs

# Starta 10 simulators manuellt
npm run simulators:10

# Stoppa alla manuella simulators
npm run simulators:stop
```

## 🔍 Monitoring

```bash
# Kontrollera att simulators körs
docker ps | grep vcp

# Följ loggar för specifik simulator
docker logs -f vcp-001

# Kontrollera WebSocket-anslutningar
curl http://localhost:3001/api/chargers
```

## 🧪 Testscenarier

### Automatiska Testscenarier
- ✅ Boot Notifications
- ✅ Authorization Requests  
- ✅ Transaction Events
- ✅ Status Notifications
- ✅ Charging Profiles
- ✅ Reconnection Handling

### Manuella Testscenarier
```bash
# Starta en transaktion
curl -X POST http://localhost:3001/api/ocpp/remotestarttransaction \
  -H "Content-Type: application/json" \
  -d '{"chargePointId": "SIM-001", "idTag": "TEST_USER"}'

# Stoppa en transaktion  
curl -X POST http://localhost:3001/api/ocpp/remotestoptransaction \
  -H "Content-Type: application/json" \
  -d '{"chargePointId": "SIM-001", "transactionId": 123}'
```

## 🏗️ Produktionsarkitektur

I produktion:

1. **Din CSMS** körs som OCPP-server (port 3002)
2. **VCP Simulators** körs som separata tjänster/containers
3. **Ingen kod-integration** - simulators är helt fristående
4. **Skalbar** - starta 100+ simulators för load testing
5. **CI/CD-vänlig** - kör simulators i pipelines

## 🔧 Troubleshooting

### Simulators ansluter inte
```bash
# Kontrollera att CSMS körs
curl http://localhost:3001/health

# Kontrollera WebSocket-port
netstat -an | grep 3002
```

### Docker-problem
```bash
# Rensa alla containers
docker-compose -f docker-compose.vcp-only.yml down -v

# Starta om
npm run vcp:start
```

### Loggar
```bash
# Alla simulator-loggar
npm run vcp:logs

# Specifik simulator
docker logs vcp-001
```

## 🎯 Fördelar med Separerad Arkitektur

✅ **Realism** - Testar hela nätverkskedjan  
✅ **Isolering** - Simulatorfel påverkar inte CSMS  
✅ **Skalbarhet** - Enkelt att starta många simulators  
✅ **CI/CD** - Perfekt för automatiserade tester  
✅ **Debugging** - Lättare att felsöka separata processer  
✅ **Produktion** - Samma arkitektur som riktiga laddare  



