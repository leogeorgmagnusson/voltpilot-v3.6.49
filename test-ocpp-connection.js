#!/usr/bin/env node

// Simple test script to verify OCPP connections
const WebSocket = require('ws');

async function testOCPPConnection(chargerId) {
  console.log(`🔌 Testing connection to ${chargerId}...`);
  
  const ws = new WebSocket(`ws://localhost:3001/ocpp/${chargerId}`);
  
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      ws.close();
      reject(new Error('Connection timeout'));
    }, 5000);
    
    ws.on('open', () => {
      console.log(`✅ Connected to ${chargerId}`);
      clearTimeout(timeout);
      
      // Send BootNotification
      const bootNotification = [2, "test-boot", "BootNotification", {
        chargePointVendor: "TestVendor",
        chargePointModel: "TestModel",
        chargePointSerialNumber: "TEST001",
        firmwareVersion: "1.0.0"
      }];
      
      ws.send(JSON.stringify(bootNotification));
      console.log(`📤 Sent BootNotification to ${chargerId}`);
    });
    
    ws.on('message', (data) => {
      const message = JSON.parse(data.toString());
      console.log(`📥 Received from ${chargerId}:`, message);
      
      if (message[0] === 3 && message[1] === "test-boot") {
        console.log(`✅ BootNotification accepted for ${chargerId}`);
        ws.close();
        resolve(true);
      }
    });
    
    ws.on('error', (error) => {
      console.error(`❌ Error connecting to ${chargerId}:`, error.message);
      clearTimeout(timeout);
      reject(error);
    });
    
    ws.on('close', () => {
      console.log(`🔌 Connection to ${chargerId} closed`);
    });
  });
}

async function testAllConnections() {
  console.log('🚀 Testing OCPP connections...\n');
  
  const chargers = ['CP001', 'CP002', 'CP003'];
  const results = [];
  
  for (const chargerId of chargers) {
    try {
      await testOCPPConnection(chargerId);
      results.push({ chargerId, status: 'success' });
    } catch (error) {
      results.push({ chargerId, status: 'failed', error: error.message });
    }
    console.log(''); // Empty line for readability
  }
  
  console.log('📊 Test Results:');
  results.forEach(result => {
    const status = result.status === 'success' ? '✅' : '❌';
    console.log(`${status} ${result.chargerId}: ${result.status}`);
    if (result.error) {
      console.log(`   Error: ${result.error}`);
    }
  });
  
  const successCount = results.filter(r => r.status === 'success').length;
  console.log(`\n🎯 Summary: ${successCount}/${chargers.length} chargers connected successfully`);
}

// Run the test
testAllConnections().catch(console.error);


