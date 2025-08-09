import { config as dotenvConfig } from 'dotenv';
import { app } from './app';
import { initializeConfig } from './services/config.service.ts';
import { initializeDataSource } from './data-source.ts';
import { appRouter } from './utils/trpc-router.ts';
import { createContext } from './utils/trpc-context.ts';
import { applyWSSHandler } from '@trpc/server/adapters/ws';
import { WebSocketServer } from 'ws';
import http from 'http';
import fs from 'fs';

// Load environment variables from .env file
dotenvConfig();

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;
const HOST = process.env.HOST || '0.0.0.0';

// Get configuration path from environment variable
const configPath = process.env.VORTEX_CONFIG_PATH;

if (!configPath) {
  console.error('❌ VORTEX_CONFIG_PATH environment variable is required');
  console.error('❌ Please set VORTEX_CONFIG_PATH to the absolute path of your vortex-ml.conf.json file');
  console.error('❌ Example: VORTEX_CONFIG_PATH=/path/to/your/project/vortex-ml.conf.json');
  process.exit(1);
}

// Validate that the configuration file exists
if (!fs.existsSync(configPath)) {
  console.error(`❌ Configuration file not found: ${configPath}`);
  console.error('❌ Please ensure the VORTEX_CONFIG_PATH points to a valid vortex-ml.conf.json file');
  process.exit(1);
}

// Initialize configuration before starting the server
async function initializeServer() {
  try {
    const config = await initializeConfig(configPath);
    console.log(`[INFO] Configuration loaded: ${config.project.name}`);
    console.log(
      `[INFO] Python environment: ${config.environment.type} at ${config.environment.path}`
    );
    
    // Initialize the database after configuration is loaded
    await initializeDataSource();
  } catch (error) {
    console.error(
      '❌ Failed to load configuration:',
      error instanceof Error ? error.message : 'Unknown error'
    );
    process.exit(1);
  }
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
    console.error(`❌ WebSocket tRPC error on ${type} ${path}:`);
    console.error('❌ Error:', error.message);
    console.error('❌ Stack:', error.stack);
  },
});

// Handle WebSocket server events
wss.on('connection', (ws) => {
  console.log(`[INFO] WebSocket connection established (${wss.clients.size} total)`);
  
  ws.on('close', () => {
    console.log(`[INFO] WebSocket connection closed (${wss.clients.size} total)`);
  });
});

process.on('SIGTERM', () => {
  console.log('[INFO] SIGTERM received');
  handler.broadcastReconnectNotification();
  wss.close();
  server.close();
});

// Initialize and start server
initializeServer().then(() => {
  server.listen(PORT, HOST, () => {
    console.log(`[INFO] Server is running at http://${HOST}:${PORT}`);
    console.log(`[INFO] Server is also accessible at http://localhost:${PORT}`);
  });
}).catch((error) => {
  console.error('❌ Failed to initialize server:', error);
  process.exit(1);
});
