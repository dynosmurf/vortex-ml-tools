import { readFileSync, existsSync } from 'fs';
import path from 'path';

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
  vortex: {
    outputDirectory: string; // Relative to config file location, e.g., "./vortex" or "./.vortex"
  };
  datasets: {
    maxFileSize: string;
    allowedFormats: string[];
    retentionDays: number;
    autoCleanup: boolean;
  };
  packages: Record<string, string>;
}

class ConfigurationService {
  private config: VortexConfig | null = null;
  private configDirectory: string | null = null;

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

      // Store the directory containing the config file for resolving relative paths
      this.configDirectory = path.dirname(configPath);
      this.config = config;

      console.log(`[INFO] Loaded Vortex configuration from: ${configPath}`);
      console.log(`[INFO] Python executable: ${config.python.executable}`);
      console.log(
        `[INFO] Project: ${config.project.name} v${config.project.version}`
      );
      console.log(`[INFO] Datasets storage: ${this.getDatasetsDirectory()}`);
      console.log(
        `[INFO] Allowed formats: ${config.datasets.allowedFormats.join(', ')}`
      );
      console.log(`[INFO] Max file size: ${config.datasets.maxFileSize}`);
      console.log(`[INFO] Vortex output directory: ${this.getVortexOutputDirectory()}`);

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
   * Get datasets configuration
   */
  getDatasetsConfig() {
    return this.getConfig().datasets;
  }

  /**
   * Get the base Vortex output directory (absolute path)
   */
  getVortexOutputDirectory(): string {
    if (!this.configDirectory) {
      throw new Error('Configuration not loaded properly - config directory not available');
    }
    
    const config = this.getConfig();
    const vortexOutputDir = config.vortex?.outputDirectory || './vortex';
    return path.resolve(this.configDirectory, vortexOutputDir);
  }

  /**
   * Get the scripts directory (absolute path)
   */
  getScriptsDirectory(): string {
    return path.join(this.getVortexOutputDirectory(), 'scripts');
  }

  /**
   * Get the visualizations directory (absolute path)
   */
  getVizsDirectory(): string {
    return path.join(this.getVortexOutputDirectory(), 'visualizations');
  }

  /**
   * Get the tasks directory (absolute path)
   */
  getTasksDirectory(): string {
    return path.join(this.getVortexOutputDirectory(), 'tasks');
  }

  /**
   * Get the datasets directory (absolute path)
   */
  getDatasetsDirectory(): string {
    return path.join(this.getVortexOutputDirectory(), 'datasets');
  }

  /**
   * Get the logs directory (absolute path)
   */
  getLogsDirectory(): string {
    return path.join(this.getVortexOutputDirectory(), 'logs');
  }

  /**
   * Get the database file path (absolute path)
   */
  getDatabasePath(): string {
    return path.join(this.getVortexOutputDirectory(), 'vortex-ml.db');
  }

  /**
   * Ensure all Vortex output directories exist
   */
  async ensureVortexDirectoriesExist(): Promise<void> {
    const { mkdir } = await import('fs/promises');
    
    const directories = [
      this.getVortexOutputDirectory(),
      this.getScriptsDirectory(),
      this.getVizsDirectory(),
      this.getTasksDirectory(),
      this.getDatasetsDirectory(),
      this.getLogsDirectory(),
    ];

    for (const directory of directories) {
      await mkdir(directory, { recursive: true });
    }
    
    console.log(`[INFO] Vortex output directories initialized`);
  }

  /**
   * Ensure vortex_utils.py symlink exists in the vortex directory
   */
  async ensureVortexUtilsSymlink(): Promise<void> {
    const { symlink } = await import('fs/promises');
    
    // Path to the source vortex_utils.py file
    const sourceUtilsPath = path.resolve(__dirname, '../../python/vortex_utils.py');
    
    // Path where the symlink should be created
    const symlinkPath = path.join(this.getVortexOutputDirectory(), 'vortex_utils.py');
    
    try {
      // Try to create the symlink
      await symlink(sourceUtilsPath, symlinkPath);
      console.log(`[INFO] Created vortex utilities symlink: ${symlinkPath} -> ${sourceUtilsPath}`);
    } catch (error: any) {
      // If symlink already exists, that's fine
      if (error.code === 'EEXIST') {
        console.log(`[INFO] Vortex utilities symlink already exists: ${symlinkPath}`);
        return;
      }
      
      // For any other error, log and throw
      console.error('❌ Failed to create vortex utilities symlink:', error);
      throw error;
    }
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

    console.log(`[INFO] Python executable validated: ${pythonPath}`);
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
export const initializeConfig = async (configPath?: string): Promise<VortexConfig> => {
  // Priority: 1. Passed parameter, 2. Environment variable, 3. Default path
  const finalConfigPath = configPath || process.env.VORTEX_CONFIG_PATH;

  if (!finalConfigPath) {
    throw new Error('No configuration path specified.');
  }

  const config = configService.loadConfig(finalConfigPath);
  
  // Ensure all Vortex directories exist
  await configService.ensureVortexDirectoriesExist();
  
  // Ensure vortex_utils.py symlink exists
  await configService.ensureVortexUtilsSymlink();
  
  return config;
};
