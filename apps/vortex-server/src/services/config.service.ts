import { readFileSync, existsSync } from 'fs';

export interface VortexConfig {
  project: {
    name: string;
    description: string;
    version: string;
  };
  python: {
    executable: string;
    version: string;
    requirements: string;
  };
  environment: {
    type: string;
    path: string;
    activate: string;
  };
  execution: {
    timeout: number;
    maxMemory: string;
    workingDirectory: string;
  };
  packages: Record<string, string>;
}

class ConfigurationService {
  private config: VortexConfig | null = null;

  /**
   * Load configuration from a specified path
   */
  loadConfig(configPath: string): VortexConfig {
    if (!existsSync(configPath)) {
      throw new Error(`Configuration file not found: ${configPath}`);
    }

    try {
      const configContent = readFileSync(configPath, 'utf-8');
      const config = JSON.parse(configContent) as VortexConfig;

      this.config = config;

      console.log(`📋 Loaded Vortex configuration from: ${configPath}`);
      console.log(`🐍 Python executable: ${config.python.executable}`);
      console.log(
        `📦 Project: ${config.project.name} v${config.project.version}`
      );

      return config;
    } catch (error) {
      throw new Error(
        `Failed to parse configuration file: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Get the current configuration
   */
  getConfig(): VortexConfig {
    if (!this.config) {
      throw new Error(
        'No configuration loaded. Please call loadConfig() first.'
      );
    }
    return this.config;
  }

  /**
   * Get the Python executable path
   */
  getPythonExecutable(): string {
    return this.getConfig().python.executable;
  }

  /**
   * Get execution timeout
   */
  getExecutionTimeout(): number {
    return this.getConfig().execution.timeout;
  }

  /**
   * Get working directory
   */
  getWorkingDirectory(): string {
    return this.getConfig().execution.workingDirectory;
  }

  /**
   * Validate that the Python executable exists and is accessible
   */
  async validatePythonExecutable(): Promise<boolean> {
    const pythonPath = this.getPythonExecutable();

    if (!existsSync(pythonPath)) {
      console.error(`❌ Python executable not found: ${pythonPath}`);
      return false;
    }

    console.log(`✅ Python executable validated: ${pythonPath}`);
    return true;
  }

  /**
   * Get configuration summary for logging
   */
  getConfigSummary(): string {
    const config = this.getConfig();
    return [
      `Project: ${config.project.name}`,
      `Python: ${config.python.executable}`,
      `Environment: ${config.environment.type}`,
      `Timeout: ${config.execution.timeout}ms`,
    ].join(', ');
  }
}

// Singleton instance
export const configService = new ConfigurationService();

// Helper function to initialize config from environment or default path
export const initializeConfig = (configPath?: string): VortexConfig => {
  // Priority: 1. Passed parameter, 2. Environment variable, 3. Default path
  const finalConfigPath =
    configPath ||
    process.env.VORTEX_CONFIG_PATH ||
    '/Users/dynosmurf/Projects/vortex-ml/python-projects/test-ml-project/vortex-ml.conf.json';

  return configService.loadConfig(finalConfigPath);
};
