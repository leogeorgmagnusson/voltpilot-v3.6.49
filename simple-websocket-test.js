#!/usr/bin/env node

// Simple WebSocket test to debug the connection issue
const WebSocket = require('ws');

console.log('🔌 Testing WebSocket connection to localhost:3001/ocpp/CP001...');

const ws = new WebSocket('ws://localhost:3001/ocpp/CP001');

ws.on('open', () => {
  console.log('✅ WebSocket connection opened successfully!');
  ws.close();
});

ws.on('error', (error) => {
  console.error('❌ WebSocket connection error:', error.message);
  console.error('Full error:', error);
});

ws.on('close', (code, reason) => {
  console.log(`🔌 WebSocket connection closed. Code: ${code}, Reason: ${reason}`);
});

// Also test the general endpoint
setTimeout(() => {
  console.log('\n🔌 Testing WebSocket connection to localhost:3001/ocpp/general...');
  
  const ws2 = new WebSocket('ws://localhost:3001/ocpp/general');
  
  ws2.on('open', () => {
    console.log('✅ General WebSocket connection opened successfully!');
    ws2.close();
  });
  
  ws2.on('error', (error) => {
    console.error('❌ General WebSocket connection error:', error.message);
  });
  
  ws2.on('close', (code, reason) => {
    console.log(`🔌 General WebSocket connection closed. Code: ${code}, Reason: ${reason}`);
  });
}, 1000);


