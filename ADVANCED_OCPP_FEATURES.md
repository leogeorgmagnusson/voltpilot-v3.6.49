# 🚀 VoltPilot Advanced OCPP 2.0.1 Features

## Overview

VoltPilot now includes comprehensive OCPP 2.0.1 advanced features based on CitrineOS Core architecture. This guide covers the newly implemented functionality.

## 🔧 **Configuration Management**

### Features Implemented
- **GetConfiguration** - Retrieve charge point configurations
- **ChangeConfiguration** - Modify charge point settings
- **GetVariables** - Get component variables
- **SetVariables** - Set component variables
- **Configuration validation** with proper error handling
- **Real-time configuration updates**

### Available Configurations
| Key | Description | Default Value | Read Only |
|-----|-------------|---------------|-----------|
| `HeartbeatInterval` | Heartbeat interval in seconds | 300 | No |
| `ConnectionTimeOut` | Connection timeout in seconds | 60 | No |
| `ResetRetries` | Number of reset retries | 3 | No |
| `MessageTimeout` | Message timeout in seconds | 30 | No |
| `MeterValueSampleInterval` | Meter value sample interval | 60 | No |
| `NumberOfConnectors` | Number of connectors | 2 | Yes |
| `ConnectorPhaseRotation` | Connector phase rotation | RST | No |
| `MaxEnergyOnInvalidId` | Max energy on invalid ID (Wh) | 5000 | No |
| `StopTransactionOnEVSideDisconnect` | Stop transaction on EV disconnect | true | No |
| `StopTransactionOnInvalidId` | Stop transaction on invalid ID | true | No |
| `LocalAuthorizeOffline` | Local authorize offline | false | No |
| `AllowOfflineTxForUnknownId` | Allow offline tx for unknown ID | false | No |
| `AuthorizationCacheEnabled` | Authorization cache enabled | true | No |
| `LocalPreAuthorize` | Local pre-authorize | false | No |
| `DisableEVSideDisconnect` | Disable EV side disconnect | false | No |

### API Endpoints
- `GET /api/ocpp/configuration` - Get all configurations
- `POST /api/ocpp/configuration` - Update configuration

### Usage Example
```bash
# Get all configurations
curl http://localhost:3001/api/ocpp/configuration

# Update configuration
curl -X POST http://localhost:3001/api/ocpp/configuration \
  -H "Content-Type: application/json" \
  -d '{
    "chargePointId": "SIM-001",
    "key": "HeartbeatInterval",
    "value": "600"
  }'
```

## ⚡ **Charging Profile Management**

### Features Implemented
- **SetChargingProfile** - Set charging profiles
- **ClearChargingProfile** - Clear charging profiles
- **GetChargingProfiles** - Retrieve charging profiles
- **Profile validation** with comprehensive checks
- **Dynamic profile creation** for smart charging
- **Effective charging limit calculation**

### Profile Types
1. **ChargePointMaxProfile** - Maximum power for charge point
2. **TxDefaultProfile** - Default profile for transactions
3. **TxProfile** - Specific transaction profile

### Profile Kinds
- **Absolute** - Fixed time-based profile
- **Recurring** - Repeating profile
- **Relative** - Relative to transaction start

### API Endpoints
- `GET /api/ocpp/charging-profiles` - Get all profiles
- `POST /api/ocpp/charging-profiles` - Set charging profile
- `DELETE /api/ocpp/charging-profiles/:id` - Clear charging profile

### Usage Example
```bash
# Set charging profile
curl -X POST http://localhost:3001/api/ocpp/charging-profiles \
  -H "Content-Type: application/json" \
  -d '{
    "chargePointId": "SIM-001",
    "chargingProfile": {
      "stackLevel": 5,
      "chargingProfilePurpose": "TxProfile",
      "chargingProfileKind": "Absolute",
      "chargingSchedule": {
        "id": 1,
        "startSchedule": "2024-01-15T10:00:00Z",
        "duration": 3600,
        "chargingRateUnit": "W",
        "chargingSchedulePeriod": [
          {
            "startPeriod": 0,
            "limit": 11000
          }
        ]
      }
    }
  }'
```

## 🔧 **Firmware Management**

### Features Implemented
- **UpdateFirmware** - Remote firmware updates
- **GetDiagnostics** - Collect diagnostic information
- **Firmware validation** with URL and parameter checks
- **Retry mechanism** for failed operations
- **Progress tracking** for updates and diagnostics
- **File storage** for diagnostic reports

### Firmware Update Process
1. **Validation** - Check firmware URL and parameters
2. **Download** - Download firmware from specified location
3. **Installation** - Install firmware on charge point
4. **Verification** - Verify installation success
5. **Retry** - Retry on failure (configurable)

### Diagnostic Collection
- **System information** - Firmware version, hardware details
- **Network information** - IP, MAC, signal strength
- **Charging statistics** - Sessions, energy, uptime
- **Error logs** - Recent errors and warnings
- **Performance metrics** - CPU, memory, temperature

### API Endpoints
- `GET /api/ocpp/firmware/updates` - Get firmware update status
- `POST /api/ocpp/firmware/update` - Initiate firmware update
- `GET /api/ocpp/firmware/diagnostics` - Get diagnostic status
- `POST /api/ocpp/firmware/diagnostics` - Collect diagnostics

### Usage Example
```bash
# Update firmware
curl -X POST http://localhost:3001/api/ocpp/firmware/update \
  -H "Content-Type: application/json" \
  -d '{
    "chargePointId": "SIM-001",
    "firmware": {
      "location": "https://example.com/firmware/v1.2.3.bin",
      "retrieveDateTime": "2024-01-15T10:00:00Z",
      "retryInterval": 300,
      "retries": 3
    }
  }'

# Collect diagnostics
curl -X POST http://localhost:3001/api/ocpp/firmware/diagnostics \
  -H "Content-Type: application/json" \
  -d '{
    "chargePointId": "SIM-001",
    "startTime": "2024-01-15T00:00:00Z",
    "stopTime": "2024-01-15T23:59:59Z"
  }'
```

## 🎯 **Smart Charging Integration**

### Dynamic Profile Creation
The system can create charging profiles dynamically based on:
- **Grid conditions** - Available power from grid
- **Time of day** - Peak/off-peak pricing
- **User preferences** - Charging speed requirements
- **Vehicle capabilities** - Maximum charging power

### Effective Limit Calculation
The system calculates the most restrictive charging limit by:
1. **Collecting all applicable profiles** for the charge point
2. **Sorting by stack level** (higher takes precedence)
3. **Finding current time period** in each schedule
4. **Selecting the lowest limit** as effective limit

## 🔒 **Security Integration**

All advanced features integrate with the security system:
- **Authentication required** for all operations
- **Audit logging** for configuration changes
- **Access control** based on user permissions
- **Secure communication** over authenticated WebSocket

## 📊 **Monitoring and Analytics**

### Real-time Monitoring
- **Configuration changes** tracked and logged
- **Charging profile effectiveness** monitored
- **Firmware update progress** tracked
- **Diagnostic collection status** monitored

### Statistics Available
- **Configuration usage** - Most modified settings
- **Profile effectiveness** - Success rates and performance
- **Firmware update success** - Success/failure rates
- **Diagnostic insights** - System health trends

## 🚀 **Frontend Integration**

### Service Center Tabs
1. **OCPP Security** - Manage authentication credentials
2. **OCPP Configuration** - Configure charge point settings
3. **Charging Profiles** - Manage charging profiles (coming soon)
4. **Firmware Management** - Handle updates and diagnostics (coming soon)

### User Interface Features
- **Real-time updates** - Live configuration changes
- **Validation feedback** - Immediate error reporting
- **Progress tracking** - Visual progress for long operations
- **Audit trail** - History of all changes

## 🔄 **OCPP Message Flow**

### Configuration Management
```
CSMS -> GetConfiguration -> Charge Point
CSMS <- ConfigurationStatus <- Charge Point

CSMS -> ChangeConfiguration -> Charge Point
CSMS <- ConfigurationStatus <- Charge Point
```

### Charging Profile Management
```
CSMS -> SetChargingProfile -> Charge Point
CSMS <- ChargingProfileStatus <- Charge Point

CSMS -> ClearChargingProfile -> Charge Point
CSMS <- ChargingProfileStatus <- Charge Point
```

### Firmware Management
```
CSMS -> UpdateFirmware -> Charge Point
CSMS <- FirmwareStatusNotification <- Charge Point

CSMS -> GetDiagnostics -> Charge Point
CSMS <- DiagnosticsStatusNotification <- Charge Point
```

## 🛠️ **Development and Testing**

### Testing Commands
```bash
# Test configuration management
curl -X POST http://localhost:3001/api/ocpp/configuration \
  -H "Content-Type: application/json" \
  -d '{"chargePointId":"SIM-001","key":"HeartbeatInterval","value":"300"}'

# Test charging profile
curl -X POST http://localhost:3001/api/ocpp/charging-profiles \
  -H "Content-Type: application/json" \
  -d '{"chargePointId":"SIM-001","chargingProfile":{"stackLevel":5,"chargingProfilePurpose":"TxProfile","chargingProfileKind":"Absolute","chargingSchedule":{"id":1,"startSchedule":"2024-01-15T10:00:00Z","duration":3600,"chargingRateUnit":"W","chargingSchedulePeriod":[{"startPeriod":0,"limit":11000}]}}}'

# Test firmware update
curl -X POST http://localhost:3001/api/ocpp/firmware/update \
  -H "Content-Type: application/json" \
  -d '{"chargePointId":"SIM-001","firmware":{"location":"https://example.com/firmware.bin","retrieveDateTime":"2024-01-15T10:00:00Z"}}'
```

## 🔮 **Future Enhancements**

### Planned Features
1. **Reservation Management** - Booking and reservation system
2. **Advanced Monitoring** - Real-time performance monitoring
3. **Load Balancing** - Intelligent power distribution
4. **Predictive Maintenance** - AI-powered maintenance scheduling
5. **Energy Management** - Grid integration and optimization

### Roadmap
- **Q1 2024**: Reservation system implementation
- **Q2 2024**: Advanced monitoring dashboard
- **Q3 2024**: Load balancing algorithms
- **Q4 2024**: AI-powered features

## 📞 **Support and Troubleshooting**

### Common Issues
1. **Configuration validation errors** - Check value ranges and formats
2. **Charging profile conflicts** - Verify stack levels and purposes
3. **Firmware update failures** - Check network connectivity and URLs
4. **Diagnostic collection issues** - Verify charge point connectivity

### Debug Commands
```bash
# Check configuration status
curl http://localhost:3001/api/ocpp/configuration

# Check charging profiles
curl http://localhost:3001/api/ocpp/charging-profiles

# Check firmware updates
curl http://localhost:3001/api/ocpp/firmware/updates

# Check diagnostics
curl http://localhost:3001/api/ocpp/firmware/diagnostics
```

---

**🎉 Congratulations!** Your VoltPilot system now includes enterprise-grade OCPP 2.0.1 advanced features, making it fully compatible with CitrineOS Core architecture and ready for production deployment.


