const WebSocket = require('ws');

const chargerId = process.env.CHARGER_ID || 'SIM-001';
const csmsUrl = process.env.CSMS_URL || 'ws://localhost:3001/ocpp';

console.log(`Starting simulator for ${chargerId} connecting to ${csmsUrl}`);

const ws = new WebSocket(csmsUrl, 'ocpp1.6');

ws.on('open', () => {
  console.log(`✅ Connected to CSMS for ${chargerId}`);
  
  // Send BootNotification
  const bootNotification = {
    messageTypeId: 2,
    uniqueId: `boot-${Date.now()}`,
    action: 'BootNotification',
    payload: {
      chargePointVendor: 'Solidstudio',
      chargePointModel: 'VirtualChargePoint',
      chargePointSerialNumber: `${chargerId}-SERIAL`,
      chargeBoxSerialNumber: `${chargerId}-BOX`,
      firmwareVersion: '1.0.0',
      iccid: '',
      imsi: '',
      meterType: 'AC',
      meterSerialNumber: `${chargerId}-METER`
    }
  };
  
  ws.send(JSON.stringify(bootNotification));
});

ws.on('message', (data) => {
  try {
    const message = JSON.parse(data);
    console.log(`📨 Received for ${chargerId}:`, message.action || 'Unknown');
    
    if (message.action === 'BootNotification') {
      // Send StatusNotification
      const statusNotification = {
        messageTypeId: 2,
        uniqueId: `status-${Date.now()}`,
        action: 'StatusNotification',
        payload: {
          connectorId: 1,
          errorCode: 'NoError',
          status: 'Available'
        }
      };
      ws.send(JSON.stringify(statusNotification));
      
      // Start a charging session after 2 seconds
      setTimeout(() => {
        startChargingSession();
      }, 2000);
    }
  } catch (error) {
    console.error(`❌ Error processing message for ${chargerId}:`, error);
  }
});

function startChargingSession() {
  console.log(`🔌 Starting charging session for ${chargerId}`);
  
  // Send StatusNotification - Charging
  const statusNotification = {
    messageTypeId: 2,
    uniqueId: `status-charging-${Date.now()}`,
    action: 'StatusNotification',
    payload: {
      connectorId: 1,
      errorCode: 'NoError',
      status: 'Charging'
    }
  };
  ws.send(JSON.stringify(statusNotification));
  
  // Send StartTransaction
  const startTransaction = {
    messageTypeId: 2,
    uniqueId: `start-${Date.now()}`,
    action: 'StartTransaction',
    payload: {
      connectorId: 1,
      idTag: 'TEST-TAG',
      meterStart: 0,
      timestamp: new Date().toISOString()
    }
  };
  ws.send(JSON.stringify(startTransaction));
  
  // Send meter values every 10 seconds
  let meterValue = 0;
  const meterInterval = setInterval(() => {
    meterValue += Math.random() * 2; // Random increment
    
    const meterValues = {
      messageTypeId: 2,
      uniqueId: `meter-${Date.now()}`,
      action: 'MeterValues',
      payload: {
        connectorId: 1,
        transactionId: 1,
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
      }
    };
    ws.send(JSON.stringify(meterValues));
  }, 10000);
  
  // Stop charging after 2 minutes
  setTimeout(() => {
    clearInterval(meterInterval);
    stopChargingSession();
  }, 120000);
}

function stopChargingSession() {
  console.log(`🔌 Stopping charging session for ${chargerId}`);
  
  // Send StopTransaction
  const stopTransaction = {
    messageTypeId: 2,
    uniqueId: `stop-${Date.now()}`,
    action: 'StopTransaction',
    payload: {
      transactionId: 1,
      timestamp: new Date().toISOString(),
      meterStop: 10.5,
      reason: 'EVDisconnected'
    }
  };
  ws.send(JSON.stringify(stopTransaction));
  
  // Send StatusNotification - Available
  setTimeout(() => {
    const statusNotification = {
      messageTypeId: 2,
      uniqueId: `status-available-${Date.now()}`,
      action: 'StatusNotification',
      payload: {
        connectorId: 1,
        errorCode: 'NoError',
        status: 'Available'
      }
    };
    ws.send(JSON.stringify(statusNotification));
  }, 1000);
}

ws.on('error', (error) => {
  console.error(`❌ WebSocket error for ${chargerId}:`, error);
});

ws.on('close', () => {
  console.log(`🔌 Connection closed for ${chargerId}`);
});
