import 'reflect-metadata';
import { DataSource } from 'typeorm';
import path from 'path';
import { promises as fs } from 'fs';
import { configService } from '../../src/services/config.service';
import { PythonCode } from '../../src/entities/python-code.entity';
import { Dataset } from '../../src/entities/dataset.entity';
import { Task } from '../../src/entities/task.entity';
import { Viz } from '../../src/entities/viz.entity';
import { Run } from '../../src/entities/run.entity';

let testDataSource: DataSource;

// Test configuration path
const TEST_CONFIG_PATH = path.join(__dirname, 'test-config.json');

/**
 * Set up test database and configuration before all tests
 */
export const setupTestEnvironment = async (): Promise<DataSource> => {
  // Create test config directory
  const testDir = path.join(__dirname, '../../test-data');
  await fs.mkdir(testDir, { recursive: true });

  // Create test vortex config
  const testConfig = {
    project: {
      name: 'Test Project',
      description: 'Test project for integration tests',
      version: '1.0.0'
    },
    python: {
      executable: 'python3',
      version: '3.9',
      requirements: 'requirements.txt'
    },
    environment: {
      type: 'local',
      path: testDir,
      activate: ''
    },
    execution: {
      timeout: 30000,
      maxMemory: '1GB',
      workingDirectory: testDir
    },
    vortex: {
      outputDirectory: './test-vortex'
    },
    datasets: {
      maxFileSize: '100MB',
      allowedFormats: ['csv', 'json', 'parquet'],
      retentionDays: 30,
      autoCleanup: false
    },
    packages: {}
  };

  // Write test config file
  await fs.writeFile(TEST_CONFIG_PATH, JSON.stringify(testConfig, null, 2));

  // Load test configuration
  configService.loadConfig(TEST_CONFIG_PATH);
  await configService.ensureVortexDirectoriesExist();

  // Create test database path
  const testDbPath = path.join(testDir, 'test-vortex', 'vortex-ml-test.db');

  // Create test data source
  testDataSource = new DataSource({
    type: 'sqlite',
    database: testDbPath,
    entities: [PythonCode, Dataset, Task, Viz, Run],
    synchronize: true,
    logging: false,
    dropSchema: true, // Clean database for each test run
  });

  // Initialize test database
  await testDataSource.initialize();

  return testDataSource;
};

/**
 * Clean up test environment after all tests
 */
export const teardownTestEnvironment = async (): Promise<void> => {
  if (testDataSource && testDataSource.isInitialized) {
    await testDataSource.destroy();
  }

  /*
  // Clean up test files
  try {
    const testDir = path.join(__dirname, '../../test-data');
    await fs.rm(testDir, { recursive: true, force: true });
    await fs.unlink(TEST_CONFIG_PATH);
  } catch (error) {
    console.warn('Failed to clean up test environment:', error);
    // Ignore cleanup errors
  }
    */
};

/**
 * Clear all data from test database tables
 */
export const clearTestData = async (): Promise<void> => {
  if (!testDataSource || !testDataSource.isInitialized) {
    throw new Error('Test database not initialized');
  }

  const entities = testDataSource.entityMetadatas;
  
  for (const entity of entities) {
    const repository = testDataSource.getRepository(entity.name);
    await repository.clear();
  }
};

/**
 * Get test data source
 */
export const getTestDataSource = (): DataSource => {
  if (!testDataSource || !testDataSource.isInitialized) {
    throw new Error('Test database not initialized');
  }
  return testDataSource;
};

// Setup and teardown hooks
beforeAll(async () => {
  await setupTestEnvironment();
});

afterAll(async () => {
  await teardownTestEnvironment();
});

beforeEach(async () => {
  await clearTestData();
});
