import { app } from './app';
import { initializeConfig } from './services/config.service.ts';
import { appRouter } from './utils/trpc-router.ts';
import { createContext } from './utils/trpc-context.ts';
import { applyWSSHandler } from '@trpc/server/adapters/ws';
import { WebSocketServer } from 'ws';
import http from 'http';
import path from 'path';

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;
const HOST = process.env.HOST || '0.0.0.0';

// Initialize configuration before starting the server
try {
  // Default to the test ML project config
  const defaultConfigPath = path.join(
    process.cwd(),
    '../../python-projects/test-ml-project/vortex-ml.conf.json'
  );

  const config = initializeConfig(defaultConfigPath);
  console.log(`🔧 Configuration loaded: ${config.project.name}`);
  console.log(
    `🐍 Python environment: ${config.environment.type} at ${config.environment.path}`
  );
} catch (error) {
  console.error(
    '❌ Failed to load configuration:',
    error instanceof Error ? error.message : 'Unknown error'
  );
  process.exit(1);
}

// Create HTTP server
const server = http.createServer(app);

// Create WebSocket server
const wss = new WebSocketServer({
  server,
});

// Apply WebSocket handler for tRPC
const handler = applyWSSHandler({
  wss,
  router: appRouter,
  createContext,
  onError: ({ error, path, type }) => {
    console.error(`🚨 WebSocket tRPC error on ${type} ${path}:`);
    console.error('📝 Error:', error.message);
    console.error('🔍 Stack:', error.stack);
  },
});

// Handle WebSocket server events
wss.on('connection', (ws) => {
  console.log(`➕ WebSocket connection established (${wss.clients.size} total)`);
  
  ws.on('close', () => {
    console.log(`➖ WebSocket connection closed (${wss.clients.size} total)`);
  });
});

process.on('SIGTERM', () => {
  console.log('SIGTERM received');
  handler.broadcastReconnectNotification();
  wss.close();
  server.close();
});

server.listen(PORT, HOST, () => {
  console.log(`🚀 Server is running at http://${HOST}:${PORT}`);
  console.log(`🚀 Server is also accessible at http://localhost:${PORT}`);
  console.log(`🔌 WebSocket server is running on the same port`);
});
