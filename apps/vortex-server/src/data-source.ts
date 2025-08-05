import 'reflect-metadata';
import { DataSource } from 'typeorm';
import 'sqlite3';
import { Message } from './entities/message.entity.ts';
import { PythonCode } from './entities/python-code.entity.ts';
import { RawDataset } from './entities/raw-dataset.entity.ts';
import { DatasetTask } from './entities/dataset-task.entity.ts';
import { Visualization } from './entities/visualization.entity.ts';
import { configService } from './services/config.service.ts';

// Create data source instance (will be configured later)
export let AppDataSource: DataSource;

/**
 * Initialize the database with the configured path from the config service
 */
export const initializeDataSource = async (): Promise<void> => {
  try {
    // Get the database path from the config service
    const databasePath = configService.getDatabasePath();

    // Create the data source with the configured path
    AppDataSource = new DataSource({
      type: 'sqlite',
      database: databasePath,
      entities: [
        Message,
        PythonCode,
        RawDataset,
        DatasetTask,
        Visualization,
      ],
      synchronize: true,
      logging: false,
    });

    // Initialize the database connection
    await AppDataSource.initialize();
    console.log(`💾 Database initialized: ${databasePath}`);
  } catch (error) {
    console.error('❌ Failed to initialize database:', error);
    throw error;
  }
};
