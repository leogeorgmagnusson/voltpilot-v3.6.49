# OCPP Virtual Charger Setup Guide

## ✅ What's Been Done

### 1. **Removed Simulator**
- ❌ Removed "Simulator" tab from navigation
- ❌ Removed simulator imports and components
- ✅ Clean navigation without simulator clutter

### 2. **Added Real OCPP Integration**
- ✅ **OCPP Configuration** (`/frontend/src/config/ocppConfig.js`)
- ✅ **OCPP Charger Manager** (`/frontend/src/components/OCPPChargerManager.jsx`)
- ✅ **Backend OCPP Routes** (`/backend/routes/ocpp.js`)
- ✅ **New "OCPP Chargers" tab** in Smart Charging

## 🚀 How to Test with Real Virtual Chargers

### **Option 1: Use Built-in Virtual Chargers (Recommended)**

1. **Go to Smart Charging tab**
2. **Click "OCPP Chargers" tab**
3. **Click "Connect All"** - connects to 3 virtual chargers:
   - **CP001** - Virtual Charger 1 (Ängelholm, AC 22kW)
   - **CP002** - Virtual Charger 2 (Farhult, DC 150kW)  
   - **CP003** - Virtual Charger 3 (Höganäs, DC 300kW)

4. **Test OCPP Commands:**
   - **Start Transaction** - Start charging session
   - **Stop Transaction** - Stop charging session
   - **Get Configuration** - Get charger settings
   - **View Real-time Status** - See connection status

### **Option 2: Connect to Real OCPP Chargers**

#### **For Real OCPP 1.6 Chargers:**
```javascript
// Update /frontend/src/config/ocppConfig.js
export const OCPP_CONFIG = {
  virtualChargers: [
    {
      id: 'YOUR_CHARGER_ID',
      name: 'Your Real Charger',
      location: 'Your Location',
      type: 'DC', // or 'AC'
      maxPower: 150, // kW
      ocppEndpoint: 'ws://YOUR_CHARGER_IP:8080/ocpp/YOUR_CHARGER_ID',
      credentials: {
        chargePointId: 'YOUR_CHARGER_ID',
        password: 'YOUR_PASSWORD'
      }
    }
  ]
}
```

#### **For OCPP 2.0.1 Chargers:**
```javascript
// Update version in config
centralSystem: {
  version: '2.0.1' // Change from '1.6'
}
```

## 🔌 OCPP Commands Available

### **Core Profile:**
- ✅ `Authorize` - Authorize charging
- ✅ `BootNotification` - Charger startup
- ✅ `ChangeAvailability` - Enable/disable charger
- ✅ `ChangeConfiguration` - Change settings
- ✅ `GetConfiguration` - Get settings
- ✅ `Heartbeat` - Keep connection alive
- ✅ `MeterValues` - Power/energy readings
- ✅ `RemoteStartTransaction` - Start charging
- ✅ `RemoteStopTransaction` - Stop charging
- ✅ `Reset` - Reset charger
- ✅ `StatusNotification` - Status updates
- ✅ `UnlockConnector` - Unlock connector

### **Smart Charging Profile:**
- ✅ `SetChargingProfile` - Set charging schedule
- ✅ `ClearChargingProfile` - Clear schedule
- ✅ `GetCompositeSchedule` - Get schedule
- ✅ `TriggerMessage` - Request data

## 📊 Real-time Features

### **Live Data:**
- 🔴 **Connection Status** - Green/Red indicators
- ⚡ **Power Readings** - Real-time kW values
- 🔋 **Transaction Status** - Active/Inactive sessions
- 📈 **Meter Values** - Energy consumption
- 🔧 **Configuration** - Charger settings

### **OCPP Command Log:**
- 📝 **Command History** - Last 50 commands
- ⏰ **Timestamps** - When commands were sent
- 📤 **Request/Response** - Full OCPP message details
- ✅ **Status Tracking** - Success/failure status

## 🎯 Testing Your Backend

### **1. Test OCPP Commands:**
```bash
# Start your backend
cd backend
npm start

# Test endpoints
curl -X POST http://localhost:3000/api/ocpp/setChargingProfile \
  -H "Content-Type: application/json" \
  -d '{"connectorId":"CP001","chargingProfile":{"id":1,"duration":3600}}'
```

### **2. Test WebSocket Connection:**
```javascript
// Connect to virtual charger
const ws = new WebSocket('ws://localhost:3000/api/ocpp/ws/CP001')
ws.onopen = () => console.log('Connected to charger')
ws.onmessage = (event) => console.log('Received:', event.data)
```

### **3. Test Smart Charging Timeline:**
1. Go to **Smart Charging** → **Power & Planning**
2. **Drag and drop** charging sessions
3. **Watch OCPP commands** in console
4. **See real-time updates** in OCPP Chargers tab

## 🔧 Configuration Options

### **Charger Types:**
- **AC Chargers** - Type 2, 22kW max
- **DC Chargers** - CCS, 150-300kW max
- **Custom Power** - Set any max power

### **Connection Settings:**
- **WebSocket URL** - `ws://host:port/ocpp/chargerId`
- **Authentication** - Charge Point ID + Password
- **Heartbeat** - Configurable interval
- **Reconnection** - Auto-reconnect on disconnect

## 🚨 Troubleshooting

### **Connection Issues:**
1. **Check WebSocket URL** - Must be correct format
2. **Verify Charger ID** - Must match OCPP server
3. **Check Network** - Firewall/port access
4. **View Console** - Check for error messages

### **OCPP Command Issues:**
1. **Check Message Format** - Must be valid OCPP 1.6/2.0.1
2. **Verify Connector ID** - Must exist on charger
3. **Check Charger Status** - Must be available
4. **View Command Log** - See request/response details

## 🎉 Benefits

### **Real Testing:**
- ✅ **No Simulator** - Test with real chargers
- ✅ **Real OCPP** - Industry standard protocol
- ✅ **Live Data** - Real-time status updates
- ✅ **Production Ready** - Same as real deployment

### **Development:**
- ✅ **Easy Setup** - Just change WebSocket URL
- ✅ **Full Control** - All OCPP commands available
- ✅ **Debug Tools** - Command logging and monitoring
- ✅ **Flexible** - Works with any OCPP charger

Your backend is now ready to test with real virtual chargers! 🚀


