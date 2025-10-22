const WebSocket = require('ws');
const readline = require('readline');

const chargerId = process.env.CHARGER_ID || 'MANUAL-001';
const csmsUrl = process.env.CSMS_URL || 'ws://localhost:3001/ocpp/MANUAL-001';

console.log(`🎮 Manual OCPP Simulator for ${chargerId}`);
console.log(`Connecting to ${csmsUrl}...\n`);

const ws = new WebSocket(csmsUrl, 'ocpp1.6');
let transactionId = null;
let isCharging = false;
let meterValue = 0;
let meterInterval = null;

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

ws.on('open', () => {
  console.log(`✅ Connected to CSMS`);
  
  // Send BootNotification
  const messageId = `boot-${Date.now()}`;
  const bootNotification = [2, messageId, 'BootNotification', {
    chargePointVendor: 'Manual',
    chargePointModel: 'ControlledCharger',
    chargePointSerialNumber: `${chargerId}-SERIAL`,
    firmwareVersion: '1.0.0'
  }];
  
  ws.send(JSON.stringify(bootNotification));
  console.log('📤 Sent BootNotification\n');
  
  showMenu();
});

ws.on('message', (data) => {
  try {
    const message = JSON.parse(data);
    const messageTypeId = message[0];
    const messageId = message[1];
    const payload = message[2];
    
    if (messageTypeId === 3) { // Response
      console.log(`📨 Response:`, payload);
      
      // Check for StartTransaction response
      if (messageId.includes('start') && payload.idTagInfo) {
        transactionId = payload.transactionId;
        console.log(`✅ Transaction started: ${transactionId}\n`);
        showMenu();
      }
      
      // Check for StopTransaction response
      if (messageId.includes('stop')) {
        transactionId = null;
        console.log(`✅ Transaction stopped\n`);
        showMenu();
      }
    }
  } catch (error) {
    console.error(`❌ Error:`, error.message);
  }
});

function showMenu() {
  console.log('\n📋 Commands:');
  console.log('  1 - Send StatusNotification (Available)');
  console.log('  2 - Start Transaction');
  console.log('  3 - Send Meter Values');
  console.log('  4 - Stop Transaction');
  console.log('  5 - Start Auto Meter Updates');
  console.log('  6 - Stop Auto Meter Updates');
  console.log('  q - Quit');
  console.log('\nEnter command: ');
}

rl.on('line', (input) => {
  const cmd = input.trim();
  
  switch(cmd) {
    case '1': // Status Available
      const statusMessageId = `status-${Date.now()}`;
      const statusNotification = [2, statusMessageId, 'StatusNotification', {
        connectorId: 1,
        errorCode: 'NoError',
        status: 'Available'
      }];
      ws.send(JSON.stringify(statusNotification));
      console.log('📤 Sent StatusNotification (Available)');
      showMenu();
      break;
      
    case '2': // Start Transaction
      if (transactionId) {
        console.log('⚠️  Transaction already active!');
        showMenu();
        break;
      }
      
      const startMessageId = `start-${Date.now()}`;
      const startTransaction = [2, startMessageId, 'StartTransaction', {
        connectorId: 1,
        idTag: 'MANUAL-USER',
        meterStart: 0,
        timestamp: new Date().toISOString()
      }];
      ws.send(JSON.stringify(startTransaction));
      console.log('📤 Sent StartTransaction');
      
      // Send Charging status
      const chargingStatusId = `charging-${Date.now()}`;
      const chargingStatus = [2, chargingStatusId, 'StatusNotification', {
        connectorId: 1,
        errorCode: 'NoError',
        status: 'Charging'
      }];
      ws.send(JSON.stringify(chargingStatus));
      console.log('📤 Sent StatusNotification (Charging)');
      break;
      
    case '3': // Send Meter Values
      if (!transactionId) {
        console.log('⚠️  No active transaction! Start one first.');
        showMenu();
        break;
      }
      
      meterValue += Math.random() * 0.5;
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
            unit: 'kWh'
          }]
        }]
      }];
      ws.send(JSON.stringify(meterValues));
      console.log(`📤 Sent MeterValues: ${meterValue.toFixed(3)} kWh`);
      showMenu();
      break;
      
    case '4': // Stop Transaction
      if (!transactionId) {
        console.log('⚠️  No active transaction to stop!');
        showMenu();
        break;
      }
      
      const stopMessageId = `stop-${Date.now()}`;
      const stopTransaction = [2, stopMessageId, 'StopTransaction', {
        transactionId: transactionId,
        timestamp: new Date().toISOString(),
        meterStop: Math.floor(meterValue * 1000),
        reason: 'Local'
      }];
      ws.send(JSON.stringify(stopTransaction));
      console.log('📤 Sent StopTransaction');
      
      // Send Available status
      const availableStatusId = `available-${Date.now()}`;
      const availableStatus = [2, availableStatusId, 'StatusNotification', {
        connectorId: 1,
        errorCode: 'NoError',
        status: 'Available'
      }];
      ws.send(JSON.stringify(availableStatus));
      console.log('📤 Sent StatusNotification (Available)');
      
      meterValue = 0;
      break;
      
    case '5': // Start auto meter updates
      if (!transactionId) {
        console.log('⚠️  No active transaction! Start one first.');
        showMenu();
        break;
      }
      
      if (meterInterval) {
        console.log('⚠️  Auto meter updates already running!');
        showMenu();
        break;
      }
      
      meterInterval = setInterval(() => {
        meterValue += Math.random() * 0.5;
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
              unit: 'kWh'
            }]
          }]
        }];
        ws.send(JSON.stringify(meterValues));
        console.log(`📤 Auto: MeterValues ${meterValue.toFixed(3)} kWh`);
      }, 5000);
      
      console.log('✅ Auto meter updates started (every 5s)');
      showMenu();
      break;
      
    case '6': // Stop auto meter updates
      if (meterInterval) {
        clearInterval(meterInterval);
        meterInterval = null;
        console.log('🛑 Auto meter updates stopped');
      } else {
        console.log('⚠️  Auto meter updates not running!');
      }
      showMenu();
      break;
      
    case 'q':
    case 'quit':
    case 'exit':
      console.log('👋 Goodbye!');
      ws.close();
      process.exit(0);
      break;
      
    default:
      console.log('❌ Unknown command');
      showMenu();
  }
});

ws.on('error', (error) => {
  console.error(`❌ WebSocket error:`, error.message);
});

ws.on('close', () => {
  console.log(`🔌 Connection closed`);
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('\n👋 Shutting down...');
  ws.close();
  process.exit(0);
});

