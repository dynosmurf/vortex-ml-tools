import 'reflect-metadata';
import { DataSource } from 'typeorm';
import 'sqlite3';
import { Message } from '../entities/message.entity';
import { PythonCode } from '../entities/python-code.entity';
import { RawDataset } from '../entities/raw-dataset.entity';
import { DatasetGenerationTask } from '../entities/dataset-generation-task.entity';
import { FeatureTask } from '../entities/feature-task.entity';
import { FinalizeTask } from '../entities/finalize-task.entity';

export const SeedDataSource = new DataSource({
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
