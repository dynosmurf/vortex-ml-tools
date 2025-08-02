import { app } from './app';
import { initializeConfig } from './services/config.service.ts';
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

app.listen(PORT, HOST, () => {
  console.log(`🚀 Server is running at http://${HOST}:${PORT}`);
  console.log(`🚀 Server is also accessible at http://localhost:${PORT}`);
});
