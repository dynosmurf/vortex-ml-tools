#!/usr/bin/env ts-node

import 'reflect-metadata';
import { SeedDataSource } from './seed-data-source';
import { DatasetGenerationTask } from '../entities/dataset-generation-task.entity';
import { RawDataset } from '../entities/raw-dataset.entity';
import { FeatureTask } from '../entities/feature-task.entity';
import { FinalizeTask } from '../entities/finalize-task.entity';
import * as fs from 'fs';
import * as path from 'path';

async function createTestDataFiles() {
  // Create a mock CSV file for testing
  const testDataDir =
    '/Users/dynosmurf/Projects/vortex-ml/python-projects/test-ml-project/datasets';

  if (!fs.existsSync(testDataDir)) {
    fs.mkdirSync(testDataDir, { recursive: true });
  }

  // Create sample CSV content
  const sampleCsvData = `id,age,income,education,purchased
1,25,50000,bachelor,yes
2,35,75000,master,no
3,45,90000,phd,yes
4,28,55000,bachelor,no
5,32,65000,master,yes
6,22,45000,bachelor,no
7,38,80000,master,yes
8,29,60000,bachelor,yes
9,41,95000,phd,no
10,26,48000,bachelor,yes`;

  // Write sample CSV files for each dataset
  const csvFiles = [
    'generation_1_v1.csv',
    'generation_2_v2.csv',
    'feature_1_v1.csv',
    'finalize_1_train.csv',
    'finalize_1_validation.csv',
    'finalize_1_test.csv',
    'finalize_3_train.csv',
    'finalize_3_validation.csv',
    'finalize_3_test.csv',
  ];

  for (const fileName of csvFiles) {
    const filePath = path.join(testDataDir, fileName);
    fs.writeFileSync(filePath, sampleCsvData);
    console.log(`Created test file: ${fileName}`);
  }
}

async function seedDatabase() {
  console.log('🌱 Starting database seed...');

  try {
    if (!SeedDataSource.isInitialized) {
      await SeedDataSource.initialize();
    }
    console.log('✅ Database connection established');

    await createTestDataFiles();
    console.log('✅ Test data files created');

    // Clear existing data in the correct order (to avoid foreign key constraints)
    console.log('🗑️ Clearing existing data...');

    // Clear raw datasets first (they reference tasks)
    const rawDatasetRepo = SeedDataSource.getRepository(RawDataset);
    await rawDatasetRepo.query('DELETE FROM raw_datasets');

    // Clear finalize tasks
    const finalizeTaskRepo = SeedDataSource.getRepository(FinalizeTask);
    await finalizeTaskRepo.query('DELETE FROM finalize_tasks');

    // Clear feature tasks
    const featureTaskRepo = SeedDataSource.getRepository(FeatureTask);
    await featureTaskRepo.query('DELETE FROM feature_tasks');

    // Clear generation tasks
    const generationTaskRepo = SeedDataSource.getRepository(
      DatasetGenerationTask
    );
    await generationTaskRepo.query('DELETE FROM dataset_generation_tasks');

    console.log('✅ Cleared existing data');

    // Create Dataset Generation Tasks
    const generationTask1 = SeedDataSource.getRepository(
      DatasetGenerationTask
    ).create({
      name: 'Test1',
      description: 'Sample dataset generation task for testing',
      tags: ['test', 'sample'],
      status: 'frozen',
      script: `
import pandas as pd
import numpy as np

# Generate sample data
np.random.seed(42)
data = {
    'id': range(1, 11),
    'age': np.random.randint(20, 50, 10),
    'income': np.random.randint(40000, 100000, 10),
    'education': np.random.choice(['bachelor', 'master', 'phd'], 10),
    'purchased': np.random.choice(['yes', 'no'], 10)
}

df = pd.DataFrame(data)
print(f"Generated dataset with {len(df)} rows and {len(df.columns)} columns")
`,
      version: 1,
      error: null,
      executionOutput: 'Generated dataset with 10 rows and 5 columns',
      frozenFromTaskId: null,
      createdAt: new Date('2024-01-01T10:00:00Z'),
      updatedAt: new Date('2024-01-01T10:08:00Z'),
    });

    await SeedDataSource.getRepository(DatasetGenerationTask).save(
      generationTask1
    );
    console.log('✅ Created first dataset generation task');

    const generationTask2 = SeedDataSource.getRepository(
      DatasetGenerationTask
    ).create({
      name: 'Test1',
      description: 'Sample dataset generation task for testing',
      tags: ['test', 'sample'],
      status: 'frozen',
      script: `
import pandas as pd
import numpy as np

# Generate sample data v2
np.random.seed(123)
data = {
    'id': range(1, 11),
    'age': np.random.randint(20, 50, 10),
    'income': np.random.randint(40000, 100000, 10),
    'education': np.random.choice(['bachelor', 'master', 'phd'], 10),
    'purchased': np.random.choice(['yes', 'no'], 10)
}

df = pd.DataFrame(data)
print(f"Generated dataset v2 with {len(df)} rows and {len(df.columns)} columns")
`,
      version: 2,
      error: null,
      executionOutput: 'Generated dataset v2 with 10 rows and 5 columns',
      frozenFromTaskId: generationTask1.id,
      createdAt: new Date('2024-01-01T11:00:00Z'),
      updatedAt: new Date('2024-01-01T11:07:00Z'),
    });

    await SeedDataSource.getRepository(DatasetGenerationTask).save(
      generationTask2
    );
    console.log('✅ Created dataset generation tasks');

    // Create Raw Datasets for generation tasks
    const rawDataset1 = SeedDataSource.getRepository(RawDataset).create({
      id: 1,
      name: 'Generated Dataset v1',
      description: 'First version of generated test dataset',
      tags: ['generated', 'test'],
      status: 'completed',
      error: null,
      metadata: { rows: 10, columns: 5, generator: 'task_1' },
      schema: {
        id: 'int64',
        age: 'int64',
        income: 'int64',
        education: 'object',
        purchased: 'object',
      },
      format: 'csv',
      filePath:
        '/Users/dynosmurf/Projects/vortex-ml/python-projects/test-ml-project/datasets/generation_1_v1.csv',
      executionTime: 450,
      fileSize: 1024,
      sourceTaskId: generationTask1.id,
      sourceType: 'generation',
      version: 1,
      previousDatasetId: null,
      createdAt: new Date('2024-01-01T10:08:00Z'),
      updatedAt: new Date('2024-01-01T10:08:00Z'),
    });

    await SeedDataSource.getRepository(RawDataset).save(rawDataset1);
    console.log('✅ Created first raw dataset');

    const rawDataset2 = SeedDataSource.getRepository(RawDataset).create({
      id: 2,
      name: 'Generated Dataset v2',
      description: 'Second version of generated test dataset',
      tags: ['generated', 'test'],
      status: 'completed',
      error: null,
      metadata: { rows: 10, columns: 5, generator: 'task_2' },
      schema: {
        id: 'int64',
        age: 'int64',
        income: 'int64',
        education: 'object',
        purchased: 'object',
      },
      format: 'csv',
      filePath:
        '/Users/dynosmurf/Projects/vortex-ml/python-projects/test-ml-project/datasets/generation_2_v2.csv',
      executionTime: 435,
      fileSize: 1024,
      sourceTaskId: generationTask2.id,
      sourceType: 'generation',
      version: 2,
      previousDatasetId: 1,
      createdAt: new Date('2024-01-01T11:07:00Z'),
      updatedAt: new Date('2024-01-01T11:07:00Z'),
    });

    await SeedDataSource.getRepository(RawDataset).save(rawDataset2);
    console.log('✅ Created raw datasets for generation tasks');

    // Create Feature Task
    const featureTask1 = SeedDataSource.getRepository(FeatureTask).create({
      name: 'Feature Engineering - Test1',
      description: 'Feature engineering task for Test1 dataset',
      inputDatasetId: rawDataset2.id, // Using the latest generation dataset
      status: 'frozen',
      script: `
import pandas as pd
import numpy as np

# Feature engineering on base dataset
df = pd.read_csv('input.csv')

# Create new features
df['age_income_ratio'] = df['age'] / df['income']
df['is_high_income'] = (df['income'] > 70000).astype(int)
df['education_score'] = df['education'].map({'bachelor': 1, 'master': 2, 'phd': 3})

# Select and output features
feature_columns = ['age', 'income', 'age_income_ratio', 'is_high_income', 'education_score']
output_df = df[feature_columns]

print("New feature columns:")
for col in output_df.columns:
    print(f"- {col}: {output_df[col].dtype}")
`,
      tags: ['features', 'test'],
      expectedColumns: [
        {
          name: 'id',
          type: 'number',
          required: true,
          description: 'Unique identifier',
        },
        {
          name: 'age',
          type: 'number',
          required: true,
          description: 'Age in years',
        },
        {
          name: 'income',
          type: 'number',
          required: true,
          description: 'Annual income',
        },
        {
          name: 'education',
          type: 'string',
          required: true,
          description: 'Education level',
        },
        {
          name: 'purchased',
          type: 'string',
          required: true,
          description: 'Purchase status',
        },
      ],
      version: 1,
      error: null,
      executionOutput: `New feature columns:
- age: int64
- income: int64
- age_income_ratio: float64
- is_high_income: int64
- education_score: int64`,
      frozenFromTaskId: null,
      createdAt: new Date('2024-01-01T12:00:00Z'),
      updatedAt: new Date('2024-01-01T12:05:00Z'),
    });

    await SeedDataSource.getRepository(FeatureTask).save(featureTask1);
    console.log('✅ Created feature task');

    // Create Raw Dataset for feature task
    const featureDataset = SeedDataSource.getRepository(RawDataset).create({
      id: 9,
      name: 'Age Groups Feature Dataset',
      description: 'Dataset with age group features added',
      tags: ['feature', 'processed'],
      status: 'completed',
      error: null,
      metadata: {
        rows: 10,
        columns: 6,
        baseDataset: 2,
        features_added: ['age_group'],
      },
      schema: {
        id: 'int64',
        age: 'int64',
        income: 'int64',
        education: 'object',
        purchased: 'object',
        age_group: 'object',
      },
      format: 'csv',
      filePath:
        '/Users/dynosmurf/Projects/vortex-ml/python-projects/test-ml-project/datasets/feature_1_v1.csv',
      executionTime: 459,
      fileSize: 1200,
      sourceTaskId: featureTask1.id,
      sourceType: 'feature',
      version: 1,
      previousDatasetId: 2,
      createdAt: new Date('2024-01-01T12:08:00Z'),
      updatedAt: new Date('2024-01-01T12:08:00Z'),
    });

    await SeedDataSource.getRepository(RawDataset).save(featureDataset);
    console.log('✅ Created feature dataset');

    // Create Finalize Tasks
    const finalizeTask1 = SeedDataSource.getRepository(FinalizeTask).create({
      name: 'Test',
      description: 'First test finalize task',
      script: `
import pandas as pd

# Load base dataset
base_df = pd.read_csv('base_dataset.csv')

# Load feature datasets and merge selected features
feature_df = pd.read_csv('feature_dataset.csv')

# Select specific feature columns
selected_columns = ['age', 'income', 'age_income_ratio']
features_to_merge = feature_df[selected_columns]

# Merge with base dataset
final_df = base_df.merge(features_to_merge, left_index=True, right_index=True)

print(f"Finalized dataset with {len(final_df)} rows and {len(final_df.columns)} columns")
`,
      tags: ['finalize', 'test'],
      status: 'frozen',
      error: null,
      executionOutput: 'Finalized dataset with 10 rows and 8 columns',
      version: 1,
      frozenFromTaskId: null,
      baseDatasetId: 9, // Will be updated after we create the feature datasets
      selectedFeatures: [
        {
          datasetId: 3, // Will be updated to match feature dataset
          datasetName: 'Feature Dataset v1',
          featureColumns: ['age', 'income', 'age_income_ratio'],
        },
      ],
      rerunAutomatically: false,
      createdAt: new Date('2024-01-01T13:00:00Z'),
      updatedAt: new Date('2024-01-01T13:16:00Z'),
    });

    await SeedDataSource.getRepository(FinalizeTask).save(finalizeTask1);
    console.log('✅ Created first finalize task');

    const finalizeTask3 = SeedDataSource.getRepository(FinalizeTask).create({
      name: 'test 3',
      description: 'Third test finalize task',
      script: `
import pandas as pd

# Load base dataset
base_df = pd.read_csv('base_dataset.csv')

# Load feature datasets and merge selected features  
feature_df = pd.read_csv('feature_dataset.csv')

# Select different feature columns
selected_columns = ['age', 'is_high_income', 'education_score']
features_to_merge = feature_df[selected_columns]

# Merge with base dataset
final_df = base_df.merge(features_to_merge, left_index=True, right_index=True)

print(f"Finalized dataset with {len(final_df)} rows and {len(final_df.columns)} columns")
`,
      tags: ['finalize', 'test'],
      status: 'frozen',
      error: null,
      executionOutput: 'Finalized dataset with 10 rows and 8 columns',
      version: 1,
      frozenFromTaskId: null,
      baseDatasetId: 9, // Will be updated after we create the feature datasets
      selectedFeatures: [
        {
          datasetId: 3, // Will be updated to match feature dataset
          datasetName: 'Feature Dataset v1',
          featureColumns: ['age', 'is_high_income', 'education_score'],
        },
      ],
      rerunAutomatically: false,
      createdAt: new Date('2024-01-01T14:00:00Z'),
      updatedAt: new Date('2024-01-01T14:17:00Z'),
    });

    await SeedDataSource.getRepository(FinalizeTask).save(finalizeTask3);
    console.log('✅ Created finalize tasks');

    // Create Raw Datasets for finalize tasks
    const finalizeDatasets = [
      // Task 1 datasets
      {
        id: 10,
        name: 'Test - Training Set',
        split: 'train',
        taskId: finalizeTask1.id,
        fileName: 'finalize_1_train.csv',
      },
      {
        id: 11,
        name: 'Test - Validation Set',
        split: 'validation',
        taskId: finalizeTask1.id,
        fileName: 'finalize_1_validation.csv',
      },
      {
        id: 12,
        name: 'Test - Test Set',
        split: 'test',
        taskId: finalizeTask1.id,
        fileName: 'finalize_1_test.csv',
      },
      // Task 3 datasets
      {
        id: 13,
        name: 'test 3 - Training Set',
        split: 'train',
        taskId: finalizeTask3.id,
        fileName: 'finalize_3_train.csv',
      },
      {
        id: 14,
        name: 'test 3 - Validation Set',
        split: 'validation',
        taskId: finalizeTask3.id,
        fileName: 'finalize_3_validation.csv',
      },
      {
        id: 15,
        name: 'test 3 - Test Set',
        split: 'test',
        taskId: finalizeTask3.id,
        fileName: 'finalize_3_test.csv',
      },
    ];

    const finalizeDatasetEntities = finalizeDatasets.map(dataset =>
      SeedDataSource.getRepository(RawDataset).create({
        id: dataset.id,
        name: dataset.name,
        description: `${dataset.split} split from finalize task`,
        tags: ['finalized', dataset.split, 'test'],
        status: 'completed',
        error: null,
        metadata: {
          split: dataset.split,
          rows:
            dataset.split === 'train'
              ? 7
              : dataset.split === 'validation'
                ? 2
                : 1,
          columns: 5,
          baseDataset: 9,
        },
        schema: {
          age: 'int64',
          income: 'int64',
          education: 'object',
          age_group: 'object',
          purchased: 'object',
        },
        format: 'csv',
        filePath: `/Users/dynosmurf/Projects/vortex-ml/python-projects/test-ml-project/datasets/${dataset.fileName}`,
        executionTime: dataset.taskId === finalizeTask1.id ? 984 : 1040,
        fileSize: 800,
        sourceTaskId: dataset.taskId,
        sourceType: 'finalize',
        version: 1,
        previousDatasetId: 9,
        createdAt: new Date(
          dataset.taskId === finalizeTask1.id
            ? '2024-01-01T13:16:00Z'
            : '2024-01-01T14:17:00Z'
        ),
        updatedAt: new Date(
          dataset.taskId === finalizeTask1.id
            ? '2024-01-01T13:16:00Z'
            : '2024-01-01T14:17:00Z'
        ),
      })
    );

    await SeedDataSource.getRepository(RawDataset).save(
      finalizeDatasetEntities
    );
    console.log('✅ Created finalize datasets');

    console.log('\n🎉 Database seeding completed successfully!');
    console.log('\n📊 Created:');
    console.log('  • 2 Dataset Generation Tasks');
    console.log('  • 1 Feature Task');
    console.log('  • 2 Finalize Tasks');
    console.log('  • 8 Raw Datasets (2 generation + 1 feature + 6 finalized)');
    console.log('  • 9 CSV test files');
  } catch (error) {
    console.error('❌ Error seeding database:', error);
    throw error;
  } finally {
    if (SeedDataSource.isInitialized) {
      await SeedDataSource.destroy();
    }
  }
}

// Run the seed script
if (require.main === module) {
  seedDatabase()
    .then(() => {
      console.log('✅ Seed script completed');
      process.exit(0);
    })
    .catch(error => {
      console.error('❌ Seed script failed:', error);
      process.exit(1);
    });
}

export { seedDatabase, createTestDataFiles };
