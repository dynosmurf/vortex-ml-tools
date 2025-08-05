#!/usr/bin/env node

const WebSocket = require('ws');

const ws = new WebSocket('ws://localhost:3000');

ws.on('open', function open() {
  console.log('✅ WebSocket connected');
  
  // Send a tRPC subscription message
  const message = {
    id: 1,
    method: 'subscription',
    params: {
      path: 'visualizationService.onExecutionUpdate',
      input: { visualizationId: 3 }
    }
  };
  
  console.log('📤 Sending subscription request:', JSON.stringify(message));
  ws.send(JSON.stringify(message));
});

ws.on('message', function message(data) {
  console.log('📥 Received:', data.toString());
});

ws.on('close', function close() {
  console.log('❌ WebSocket connection closed');
});

ws.on('error', function error(err) {
  console.error('🚨 WebSocket error:', err.message);
});

// Keep the script running for a few seconds
setTimeout(() => {
  ws.close();
  process.exit(0);
}, 5000);
