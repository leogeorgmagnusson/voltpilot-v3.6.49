const WebSocket = require('ws');

const chargerId = process.env.CHARGER_ID || 'SIM-001';
const csmsUrl = process.env.CSMS_URL || 'ws://localhost:3001/ocpp';

console.log(`🚀 Starting simulator for ${chargerId} connecting to ${csmsUrl}`);

// Create WebSocket connection
const ws = new WebSocket(csmsUrl, 'ocpp1.6');

let transactionId = 1;
let meterValue = 0;
let isCharging = false;

ws.on('open', () => {
  console.log(`✅ Connected to CSMS for ${chargerId}`);
  
  // Send BootNotification in OCPP 1.6 format: [messageTypeId, messageId, action, payload]
  const messageId = `boot-${Date.now()}`;
  const bootNotification = [2, messageId, 'BootNotification', {
    chargePointVendor: 'Solidstudio',
    chargePointModel: 'VirtualChargePoint',
    chargePointSerialNumber: `${chargerId}-SERIAL`,
    chargeBoxSerialNumber: `${chargerId}-BOX`,
    firmwareVersion: '1.0.0',
    iccid: '',
    imsi: '',
    meterType: 'AC',
    meterSerialNumber: `${chargerId}-METER`
  }];
  
  console.log(`📤 Sending BootNotification for ${chargerId}`);
  ws.send(JSON.stringify(bootNotification));
});

ws.on('message', (data) => {
  try {
    const message = JSON.parse(data);
    // OCPP format: [messageTypeId, messageId, action/payload, payload?]
    const messageTypeId = message[0];
    const messageId = message[1];
    const actionOrPayload = message[2];
    const payload = message[3];
    
    // MessageTypeId 2 = CALL (request from server)
    if (messageTypeId === 2) {
      const action = actionOrPayload;
      console.log(`📨 Received command for ${chargerId}: ${action}`);
      
      // Handle RemoteStopTransaction
      if (action === 'RemoteStopTransaction') {
        console.log(`🛑 RemoteStopTransaction received for ${chargerId}. MessageID: ${messageId}, Payload:`, payload);
        
        // Send response
        const response = [3, messageId, { status: 'Accepted' }];
        console.log(`📤 Sending response:`, JSON.stringify(response));
        ws.send(JSON.stringify(response));
        console.log(`✅ Response sent for messageId: ${messageId}`);
        
        // Actually stop the transaction
        if (isCharging) {
          stopChargingSession();
        }
      }
      // Handle RemoteStartTransaction
      else if (action === 'RemoteStartTransaction') {
        console.log(`▶️ RemoteStartTransaction received for ${chargerId}`);
        
        // Send response
        const response = [3, messageId, { status: 'Accepted' }];
        ws.send(JSON.stringify(response));
        console.log(`📤 Sent RemoteStartTransaction response`);
        
        // Actually start if not already charging
        if (!isCharging) {
          setTimeout(() => startChargingSession(), 1000);
        }
      }
    }
    // MessageTypeId 3 = CALLRESULT (response from server)
    else if (messageTypeId === 3) {
      const responsePayload = actionOrPayload;
      console.log(`✅ Response received for ${chargerId}:`, responsePayload);
      
      // Check if this is boot notification response
      if (messageId.includes('boot')) {
        console.log(`✅ BootNotification accepted for ${chargerId}`);
        
        // Send StatusNotification - Available
        const statusMessageId = `status-${Date.now()}`;
        const statusNotification = [2, statusMessageId, 'StatusNotification', {
          connectorId: 1,
          errorCode: 'NoError',
          status: 'Available'
        }];
        console.log(`📤 Sending StatusNotification (Available) for ${chargerId}`);
        ws.send(JSON.stringify(statusNotification));
        
        // Start a charging session after 3 seconds
        setTimeout(() => {
          startChargingSession();
        }, 3000);
      }
    }
  } catch (error) {
    console.error(`❌ Error processing message for ${chargerId}:`, error);
  }
});

function startChargingSession() {
  if (isCharging) return;
  
  isCharging = true;
  console.log(`🔌 Starting charging session for ${chargerId}`);
  
  // Send StatusNotification - Charging
  const statusMessageId = `status-charging-${Date.now()}`;
  const statusNotification = [2, statusMessageId, 'StatusNotification', {
    connectorId: 1,
    errorCode: 'NoError',
    status: 'Charging'
  }];
  console.log(`📤 Sending StatusNotification (Charging) for ${chargerId}`);
  ws.send(JSON.stringify(statusNotification));
  
  // Send StartTransaction
  const startMessageId = `start-${Date.now()}`;
  const startTransaction = [2, startMessageId, 'StartTransaction', {
    connectorId: 1,
    idTag: 'TEST-TAG',
    meterStart: 0,
    timestamp: new Date().toISOString()
  }];
  console.log(`📤 Sending StartTransaction for ${chargerId}`);
  ws.send(JSON.stringify(startTransaction));
  
  // Send meter values every 5 seconds
  const meterInterval = setInterval(() => {
    if (!isCharging) {
      clearInterval(meterInterval);
      return;
    }
    
    meterValue += Math.random() * 0.5; // Random increment
    
    const meterMessageId = `meter-${Date.now()}`;
    const meterValues = [2, meterMessageId, 'MeterValues', {
      connectorId: 1,
      transactionId: transactionId,
      meterValue: [{
        timestamp: new Date().toISOString(),
        sampledValue: [{
          value: meterValue.toFixed(3),
          context: 'Sample.Periodic',
          format: 'Raw',
          measurand: 'Energy.Active.Import.Register',
          phase: 'L1',
          location: 'Outlet',
          unit: 'kWh'
        }]
      }]
    }];
    console.log(`📤 Sending MeterValues for ${chargerId}: ${meterValue.toFixed(3)} kWh`);
    ws.send(JSON.stringify(meterValues));
  }, 5000);
  
  // Stop charging after 2 minutes
  setTimeout(() => {
    if (isCharging) {
      stopChargingSession();
    }
  }, 120000);
}

function stopChargingSession() {
  if (!isCharging) return;
  
  isCharging = false;
  console.log(`🔌 Stopping charging session for ${chargerId}`);
  
  // Send StopTransaction
  const stopMessageId = `stop-${Date.now()}`;
  const stopTransaction = [2, stopMessageId, 'StopTransaction', {
    transactionId: transactionId,
    timestamp: new Date().toISOString(),
    meterStop: Math.floor(meterValue * 1000), // Convert to Wh
    reason: 'EVDisconnected'
  }];
  console.log(`📤 Sending StopTransaction for ${chargerId}`);
  ws.send(JSON.stringify(stopTransaction));
  
  // Send StatusNotification - Available
  setTimeout(() => {
    const statusMessageId = `status-available-${Date.now()}`;
    const statusNotification = [2, statusMessageId, 'StatusNotification', {
      connectorId: 1,
      errorCode: 'NoError',
      status: 'Available'
    }];
    console.log(`📤 Sending StatusNotification (Available) for ${chargerId}`);
    ws.send(JSON.stringify(statusNotification));
    
    // Start a new session after 10 seconds
    setTimeout(() => {
      transactionId++;
      meterValue = 0;
      startChargingSession();
    }, 10000);
  }, 1000);
}

ws.on('error', (error) => {
  console.error(`❌ WebSocket error for ${chargerId}:`, error);
});

ws.on('close', () => {
  console.log(`🔌 Connection closed for ${chargerId}`);
  // Try to reconnect after 5 seconds
  setTimeout(() => {
    console.log(`🔄 Attempting to reconnect ${chargerId}...`);
    // Restart the simulator
    process.exit(0);
  }, 5000);
});

// Keep the process alive
process.on('SIGINT', () => {
  console.log(`🛑 Shutting down simulator for ${chargerId}`);
  ws.close();
  process.exit(0);
});
