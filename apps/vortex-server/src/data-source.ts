import 'reflect-metadata';
import { DataSource } from 'typeorm';
import 'sqlite3';
import { Message } from './entities/message.entity.ts';
import { PythonCode } from './entities/python-code.entity.ts';
import { RawDataset } from './entities/raw-dataset.entity.ts';
import { DatasetGenerationTask } from './entities/dataset-generation-task.entity.ts';
import { FeatureTask } from './entities/feature-task.entity.ts';
import { FinalizeTask } from './entities/finalize-task.entity.ts';

export const AppDataSource = new DataSource({
  type: 'sqlite',
  database: 'vortex-ml.db',
  entities: [
    Message,
    PythonCode,
    RawDataset,
    DatasetGenerationTask,
    FeatureTask,
    FinalizeTask,
  ],
  synchronize: true,
  logging: false,
});

// to initialize the initial connection with the database, register all entities
// and "synchronize" database schema, call "initialize()" method of a newly created database
// once in your application bootstrap
AppDataSource.initialize()
  .then(() => {
    // here you can start to work with your database
    console.log('Data source init.');
  })
  .catch(error => console.log(error));
