import { Repository } from 'typeorm';
import { AppDataSource } from '../data-source';
import {
  FinalizeTask,
  SelectedFeature,
} from '../entities/finalize-task.entity';
import { RawDataset } from '../entities/raw-dataset.entity';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { randomUUID } from 'crypto';
import { z } from 'zod';
import { publicProcedure, router } from '../utils/trpc';
import { configService } from './config.service';

export class FinalizeTaskService {
  private finalizeTaskRepository: Repository<FinalizeTask>;
  private rawDatasetRepository: Repository<RawDataset>;

  constructor() {
    this.finalizeTaskRepository = AppDataSource.getRepository(FinalizeTask);
    this.rawDatasetRepository = AppDataSource.getRepository(RawDataset);
  }

  async list(): Promise<FinalizeTask[]> {
    console.log('[FinalizeTaskService] Finding all finalize tasks');
    return this.finalizeTaskRepository.find({
      relations: ['baseDataset'],
      order: { createdAt: 'DESC' },
    });
  }

  async getById(id: number): Promise<FinalizeTask | null> {
    console.log(`[FinalizeTaskService] Finding finalize task by id: ${id}`);
    return this.finalizeTaskRepository.findOne({
      where: { id },
      relations: ['baseDataset'],
    });
  }

  async create(data: {
    name: string;
    description: string;
    script: string;
    tags: string[];
    baseDatasetId: number;
    selectedFeatures: SelectedFeature[];
    rerunAutomatically: boolean;
  }): Promise<FinalizeTask> {
    console.log(
      `[FinalizeTaskService] Creating new finalize task: ${data.name}`
    );

    // Verify the base dataset exists
    const baseDataset = await this.rawDatasetRepository.findOne({
      where: { id: data.baseDatasetId },
    });

    if (!baseDataset) {
      throw new Error(`Base dataset with id ${data.baseDatasetId} not found`);
    }

    // Verify all selected feature datasets exist
    for (const feature of data.selectedFeatures) {
      const featureDataset = await this.rawDatasetRepository.findOne({
        where: { id: feature.datasetId },
      });

      if (!featureDataset) {
        throw new Error(
          `Feature dataset with id ${feature.datasetId} not found`
        );
      }
    }

    const task = this.finalizeTaskRepository.create({
      ...data,
      status: 'draft',
    });

    return this.finalizeTaskRepository.save(task);
  }

  async update(
    id: number,
    data: Partial<{
      name: string;
      description: string;
      script: string;
      tags: string[];
      baseDatasetId: number;
      selectedFeatures: SelectedFeature[];
      rerunAutomatically: boolean;
    }>
  ): Promise<FinalizeTask> {
    console.log(`[FinalizeTaskService] Updating finalize task ${id}`);

    const task = await this.finalizeTaskRepository.findOne({ where: { id } });
    if (!task) {
      throw new Error(`Finalize task with id ${id} not found`);
    }

    if (task.status === 'frozen') {
      throw new Error('Cannot update a frozen finalize task');
    }

    // If updating baseDatasetId, verify it exists
    if (data.baseDatasetId) {
      const baseDataset = await this.rawDatasetRepository.findOne({
        where: { id: data.baseDatasetId },
      });

      if (!baseDataset) {
        throw new Error(`Base dataset with id ${data.baseDatasetId} not found`);
      }
    }

    // If updating selectedFeatures, verify all datasets exist
    if (data.selectedFeatures) {
      for (const feature of data.selectedFeatures) {
        const featureDataset = await this.rawDatasetRepository.findOne({
          where: { id: feature.datasetId },
        });

        if (!featureDataset) {
          throw new Error(
            `Feature dataset with id ${feature.datasetId} not found`
          );
        }
      }
    }

    Object.assign(task, data);
    return this.finalizeTaskRepository.save(task);
  }

  async delete(id: number): Promise<void> {
    console.log(`[FinalizeTaskService] Deleting finalize task ${id}`);

    const task = await this.finalizeTaskRepository.findOne({ where: { id } });
    if (!task) {
      throw new Error(`Finalize task with id ${id} not found`);
    }

    if (task.status === 'frozen') {
      throw new Error('Cannot delete a frozen finalize task');
    }

    await this.finalizeTaskRepository.delete(id);
  }

  async createNewVersion(
    frozenTaskId: number,
    updates: {
      name: string;
      description: string;
      script: string;
      tags: string[];
      baseDatasetId: number;
      selectedFeatures: SelectedFeature[];
      rerunAutomatically: boolean;
    }
  ): Promise<FinalizeTask> {
    console.log(
      `[FinalizeTaskService] Creating new version from frozen finalize task ${frozenTaskId}`
    );

    const frozenTask = await this.finalizeTaskRepository.findOne({
      where: { id: frozenTaskId },
    });

    if (!frozenTask) {
      throw new Error(`Finalize task with id ${frozenTaskId} not found`);
    }

    if (frozenTask.status !== 'frozen') {
      throw new Error('Can only create new version from frozen finalize tasks');
    }

    const newTask = this.finalizeTaskRepository.create({
      ...updates,
      version: frozenTask.version + 1,
      frozenFromTaskId: frozenTaskId,
      status: 'draft',
    });

    return this.finalizeTaskRepository.save(newTask);
  }

  async execute(id: number): Promise<FinalizeTask> {
    console.log(`[FinalizeTaskService] Executing finalize task ${id}`);

    const task = await this.finalizeTaskRepository.findOne({
      where: { id },
      relations: ['baseDataset'],
    });

    if (!task) {
      throw new Error(`Finalize task with id ${id} not found`);
    }

    // Set status to executing
    task.status = 'executing';
    task.error = null;
    task.executionOutput = null;
    await this.finalizeTaskRepository.save(task);

    try {
      // Check if this is a re-execution
      const previousDatasets = await this.rawDatasetRepository.find({
        where: { sourceTaskId: id, sourceType: 'finalize' },
        order: { version: 'DESC' },
      });

      const isReExecution = previousDatasets.length > 0;

      // Ensure datasets directory exists
      const datasetsDir = configService.getDatasetsStorageDirectory();

      if (!fs.existsSync(datasetsDir)) {
        fs.mkdirSync(datasetsDir, { recursive: true });
      }

      const executionId = randomUUID();
      const outputBaseName = `finalize_${task.name.toLowerCase().replace(/\s+/g, '_')}_${executionId}`;

      // Load feature datasets and collect their data
      const featureDataInfo = await this.loadFeatureDatasets(
        task.selectedFeatures
      );

      // Create script with all necessary data
      const scriptContent = this.generateFinalizeScript(
        task,
        executionId,
        datasetsDir,
        outputBaseName,
        featureDataInfo
      );

      const scriptPath = path.join(datasetsDir, `script_${executionId}.py`);
      fs.writeFileSync(scriptPath, scriptContent);

      const startTime = Date.now();

      // Execute the script
      const pythonPath =
        configService.getConfig().python.executable || 'python';

      const output = await new Promise<{ stdout: string; stderr: string }>(
        (resolve, reject) => {
          const child = spawn(pythonPath, [scriptPath], {
            cwd: path.dirname(scriptPath),
          });

          let stdout = '';
          let stderr = '';

          child.stdout?.on('data', data => {
            stdout += data.toString();
            // Update execution output in real-time
            task.executionOutput = stdout;
            this.finalizeTaskRepository.save(task);
          });

          child.stderr?.on('data', data => {
            stderr += data.toString();
          });

          child.on('close', code => {
            if (code === 0) {
              resolve({ stdout, stderr });
            } else {
              reject(new Error(`Script execution failed: ${stderr}`));
            }
          });

          child.on('error', err => {
            reject(new Error(`Failed to execute script: ${err.message}`));
          });
        }
      );

      const executionTime = (Date.now() - startTime) / 1000;

      // Process the generated datasets
      const datasets = await this.processGeneratedDatasets(
        task,
        outputBaseName,
        datasetsDir,
        executionTime,
        output.stdout,
        isReExecution
      );

      // Mark task as frozen
      task.status = 'frozen';
      task.executionOutput = output.stdout;
      await this.finalizeTaskRepository.save(task);

      // Clean up script file
      try {
        fs.unlinkSync(scriptPath);
      } catch (err) {
        console.warn('Failed to clean up script file:', err);
      }

      console.log(
        `[FinalizeTaskService] Finalize task ${task.id} completed, ${datasets.length} datasets created`
      );
      return task;
    } catch (error: any) {
      console.log(
        `[FinalizeTaskService] Error in execute for id ${id}:`,
        error.message
      );

      // Mark task as error
      task.status = 'error';
      task.error = error.message;
      await this.finalizeTaskRepository.save(task);

      throw error;
    }
  }

  private async loadFeatureDatasets(
    selectedFeatures: SelectedFeature[]
  ): Promise<
    Array<{
      dataset: RawDataset;
      selectedColumns: string[];
    }>
  > {
    const result = [];

    for (const feature of selectedFeatures) {
      const dataset = await this.rawDatasetRepository.findOne({
        where: { id: feature.datasetId },
      });

      if (!dataset) {
        throw new Error(
          `Feature dataset with id ${feature.datasetId} not found`
        );
      }

      result.push({
        dataset,
        selectedColumns: feature.featureColumns,
      });
    }

    return result;
  }

  private generateFinalizeScript(
    task: FinalizeTask,
    executionId: string,
    datasetsDir: string,
    outputBaseName: string,
    featureDataInfo: Array<{ dataset: RawDataset; selectedColumns: string[] }>
  ): string {
    // Prepare feature dataset loading code
    const featureLoadingCode = featureDataInfo
      .map(
        (info, index) => `
# Load feature dataset ${index + 1}: ${info.dataset.name}
try:
    if "${info.dataset.filePath}".endswith('.csv'):
        feature_df_${index} = pd.read_csv("${info.dataset.filePath}")
    elif "${info.dataset.filePath}".endswith('.json'):
        feature_df_${index} = pd.read_json("${info.dataset.filePath}")
    elif "${info.dataset.filePath}".endswith('.parquet'):
        feature_df_${index} = pd.read_parquet("${info.dataset.filePath}")
    else:
        raise ValueError(f"Unsupported feature dataset format: ${info.dataset.filePath}")
    
    # Select only the specified columns
    selected_columns_${index} = ${JSON.stringify(info.selectedColumns)}
    available_columns_${index} = list(feature_df_${index}.columns)
    missing_columns_${index} = [col for col in selected_columns_${index} if col not in available_columns_${index}]
    
    if missing_columns_${index}:
        raise ValueError(f"Missing columns in feature dataset ${info.dataset.name}: {missing_columns_${index}}")
    
    feature_df_${index} = feature_df_${index}[selected_columns_${index}]
    print(f"✅ Loaded feature dataset ${index + 1} (${info.dataset.name}): {feature_df_${index}.shape[0]} rows, {feature_df_${index}.shape[1]} features")
    
except Exception as e:
    print(f"❌ Error loading feature dataset ${index + 1} (${info.dataset.name}): {str(e)}")
    sys.exit(1)
`
      )
      .join('\n');

    // Create the list of feature dataframes for the user script
    const featureDataframes = featureDataInfo
      .map((_, index) => `feature_df_${index}`)
      .join(', ');

    return `
import pandas as pd
import json
import sys
import os
from pathlib import Path

# Set up paths
execution_id = "${executionId}"
datasets_dir = "${datasetsDir}"
base_dataset_path = "${task.baseDataset.filePath}"
output_base_path = os.path.join(datasets_dir, "${outputBaseName}")

# Load base dataset
try:
    if base_dataset_path.endswith('.csv'):
        base_df = pd.read_csv(base_dataset_path)
    elif base_dataset_path.endswith('.json'):
        base_df = pd.read_json(base_dataset_path)
    elif base_dataset_path.endswith('.parquet'):
        base_df = pd.read_parquet(base_dataset_path)
    else:
        raise ValueError(f"Unsupported base dataset format: {base_dataset_path}")
    
    print(f"✅ Loaded base dataset: {base_df.shape[0]} rows, {base_df.shape[1]} columns")
    
except Exception as e:
    print(f"❌ Error loading base dataset: {str(e)}")
    sys.exit(1)

${featureLoadingCode}

# Combine feature dataframes into a list for user script
feature_datasets = [${featureDataframes}] if ${featureDataInfo.length} > 0 else []

# User's finalization script
try:
    # Available variables:
    # - base_df: The base dataset as a pandas DataFrame
    # - feature_datasets: List of feature DataFrames (selected columns only)
    # 
    # Expected outputs:
    # - train_df: Training dataset (required)
    # - val_df: Validation dataset (optional)
    # - test_df: Test dataset (optional)
    
    # Indent user script properly
${task.script
  .split('\n')
  .map(line => (line.trim() ? `    ${line}` : '    # Empty line'))
  .join('\n')}
    
except Exception as e:
    print(f"❌ Error in user script: {str(e)}")
    import traceback
    traceback.print_exc()
    sys.exit(1)

# Save the results
try:
    datasets_created = []
    
    # Check for required train dataset
    if 'train_df' not in locals():
        raise ValueError("Script must define 'train_df' variable with the training dataset")
    
    if not isinstance(train_df, pd.DataFrame):
        raise ValueError("'train_df' must be a pandas DataFrame")
    
    # Save train dataset
    train_path = output_base_path + "_train.csv"
    train_df.to_csv(train_path, index=False)
    datasets_created.append(('train', train_path, train_df.shape))
    print(f"✅ Training dataset saved: {train_path}")
    print(f"📊 Training shape: {train_df.shape[0]} rows, {train_df.shape[1]} columns")
    
    # Save validation dataset if provided
    if 'val_df' in locals() and val_df is not None:
        if not isinstance(val_df, pd.DataFrame):
            raise ValueError("'val_df' must be a pandas DataFrame")
        
        val_path = output_base_path + "_validation.csv"
        val_df.to_csv(val_path, index=False)
        datasets_created.append(('validation', val_path, val_df.shape))
        print(f"✅ Validation dataset saved: {val_path}")
        print(f"📊 Validation shape: {val_df.shape[0]} rows, {val_df.shape[1]} columns")
    
    # Save test dataset if provided
    if 'test_df' in locals() and test_df is not None:
        if not isinstance(test_df, pd.DataFrame):
            raise ValueError("'test_df' must be a pandas DataFrame")
        
        test_path = output_base_path + "_test.csv"
        test_df.to_csv(test_path, index=False)
        datasets_created.append(('test', test_path, test_df.shape))
        print(f"✅ Test dataset saved: {test_path}")
        print(f"📊 Test shape: {test_df.shape[0]} rows, {test_df.shape[1]} columns")
    
    # Print summary
    print(f"📋 Datasets created: {', '.join([ds[0] for ds in datasets_created])}")
    
    # Print column info for train dataset (as reference)
    print("📋 Final dataset columns:")
    for col in train_df.columns:
        print(f"  - {col}: {train_df[col].dtype}")
        
except Exception as e:
    print(f"❌ Error saving results: {str(e)}")
    import traceback
    traceback.print_exc()
    sys.exit(1)

print("🎉 Dataset finalization completed successfully!")
`;
  }

  private async processGeneratedDatasets(
    task: FinalizeTask,
    outputBaseName: string,
    datasetsDir: string,
    executionTime: number,
    output: string,
    isReExecution: boolean
  ): Promise<RawDataset[]> {
    const datasets: RawDataset[] = [];
    const datasetTypes = ['train', 'validation', 'test'];

    let version = 1;
    if (isReExecution) {
      const existingDatasets = await this.rawDatasetRepository.find({
        where: { sourceTaskId: task.id, sourceType: 'finalize' },
        order: { version: 'DESC' },
      });

      if (existingDatasets.length > 0) {
        version = existingDatasets[0].version + 1;
      }
    }

    for (const datasetType of datasetTypes) {
      const filePath = path.join(
        datasetsDir,
        `${outputBaseName}_${datasetType}.csv`
      );

      if (fs.existsSync(filePath)) {
        const fileStats = fs.statSync(filePath);
        const metadata = this.parseMetadataFromOutput(output, datasetType);
        const schema = this.parseSchemaFromOutput(output);

        const dataset = this.rawDatasetRepository.create({
          name: `${task.name}_${datasetType}_v${version}`,
          description: `${datasetType.charAt(0).toUpperCase() + datasetType.slice(1)} dataset from finalization - ${task.description}`,
          tags: [...task.tags, datasetType, 'finalized'],
          status: 'completed',
          metadata,
          schema,
          format: 'csv',
          filePath,
          executionTime,
          fileSize: fileStats.size,
          sourceTaskId: task.id,
          sourceType: 'finalize',
          version,
          previousDatasetId: null,
        });

        await this.rawDatasetRepository.save(dataset);
        datasets.push(dataset);

        console.log(
          `[FinalizeTaskService] Created ${datasetType} dataset ${dataset.id} for task ${task.id}`
        );
      }
    }

    return datasets;
  }

  private parseMetadataFromOutput(
    output: string,
    datasetType: string
  ): Record<string, any> {
    const metadata: Record<string, any> = { datasetType };

    // Extract shape information for specific dataset type
    const shapeRegex = new RegExp(
      `${datasetType.charAt(0).toUpperCase() + datasetType.slice(1)} shape: (\\d+) rows, (\\d+) columns`
    );
    const shapeMatch = output.match(shapeRegex);
    if (shapeMatch) {
      metadata.rows = parseInt(shapeMatch[1]);
      metadata.columns = parseInt(shapeMatch[2]);
    }

    return metadata;
  }

  private parseSchemaFromOutput(output: string): Record<string, string> {
    const schema: Record<string, string> = {};

    // Extract column information
    const columnSection = output.split('📋 Final dataset columns:')[1];
    if (columnSection) {
      const lines = columnSection.split('\n');
      for (const line of lines) {
        const match = line.match(/\s*- (.+): (.+)/);
        if (match) {
          schema[match[1]] = match[2];
        }
      }
    }

    return schema;
  }

  // Method to trigger automatic re-execution when input datasets change
  async triggerAutomaticRerun(datasetId: number): Promise<void> {
    console.log(
      `[FinalizeTaskService] Checking for automatic reruns for dataset ${datasetId}`
    );

    // Find finalize tasks that use this dataset as base dataset or in selected features
    const tasksToRerun = await this.finalizeTaskRepository.find({
      where: {
        rerunAutomatically: true,
        status: 'frozen',
      },
    });

    const relevantTasks = tasksToRerun.filter(task => {
      // Check if dataset is the base dataset
      if (task.baseDatasetId === datasetId) {
        return true;
      }

      // Check if dataset is in selected features
      return task.selectedFeatures.some(
        feature => feature.datasetId === datasetId
      );
    });

    console.log(
      `[FinalizeTaskService] Found ${relevantTasks.length} finalize tasks to rerun for dataset ${datasetId}`
    );

    for (const task of relevantTasks) {
      console.log(
        `[FinalizeTaskService] Automatically re-executing finalize task ${task.id} (${task.name})`
      );
      try {
        // Before re-executing, update to latest versions of input datasets
        await this.updateToLatestInputDatasets(task);

        await this.execute(task.id);
      } catch (error) {
        console.error(
          `[FinalizeTaskService] Failed to auto-rerun task ${task.id}:`,
          error
        );
      }
    }
  }

  // Helper method to update a finalize task to use the latest versions of its input datasets
  private async updateToLatestInputDatasets(task: FinalizeTask): Promise<void> {
    try {
      let needsUpdate = false;

      // Update base dataset to latest version
      const currentBaseDataset = await this.rawDatasetRepository.findOne({
        where: { id: task.baseDatasetId },
      });

      if (currentBaseDataset) {
        const latestBaseDataset = await this.rawDatasetRepository.findOne({
          where: {
            sourceTaskId: currentBaseDataset.sourceTaskId,
            sourceType: currentBaseDataset.sourceType,
            status: 'completed',
          },
          order: { version: 'DESC' },
        });

        if (latestBaseDataset && latestBaseDataset.id !== task.baseDatasetId) {
          console.log(
            `[FinalizeTaskService] Updating finalize task ${task.id} base dataset from ${task.baseDatasetId} to ${latestBaseDataset.id}`
          );
          task.baseDatasetId = latestBaseDataset.id;
          needsUpdate = true;
        }
      }

      // Update feature datasets to latest versions
      const updatedFeatures: SelectedFeature[] = [];

      for (const feature of task.selectedFeatures) {
        const currentFeatureDataset = await this.rawDatasetRepository.findOne({
          where: { id: feature.datasetId },
        });

        if (currentFeatureDataset) {
          const latestFeatureDataset = await this.rawDatasetRepository.findOne({
            where: {
              sourceTaskId: currentFeatureDataset.sourceTaskId,
              sourceType: currentFeatureDataset.sourceType,
              status: 'completed',
            },
            order: { version: 'DESC' },
          });

          if (
            latestFeatureDataset &&
            latestFeatureDataset.id !== feature.datasetId
          ) {
            console.log(
              `[FinalizeTaskService] Updating finalize task ${task.id} feature dataset from ${feature.datasetId} to ${latestFeatureDataset.id}`
            );
            updatedFeatures.push({
              ...feature,
              datasetId: latestFeatureDataset.id,
              datasetName: latestFeatureDataset.name,
            });
            needsUpdate = true;
          } else {
            updatedFeatures.push(feature);
          }
        } else {
          updatedFeatures.push(feature);
        }
      }

      if (needsUpdate) {
        await this.finalizeTaskRepository.update(task.id, {
          baseDatasetId: task.baseDatasetId,
          selectedFeatures: updatedFeatures,
        });

        // Update the in-memory task object
        task.selectedFeatures = updatedFeatures;
      }
    } catch (error) {
      console.warn(
        `[FinalizeTaskService] Failed to update input datasets for task ${task.id}:`,
        error
      );
      // Don't throw - we can still try to execute with the old datasets
    }
  }
}

// Selected feature schema
const selectedFeatureSchema = z.object({
  datasetId: z.number(),
  datasetName: z.string(),
  featureColumns: z.array(z.string()),
});

// tRPC service endpoints
const finalizeTaskService = new FinalizeTaskService();

export const finalizeTaskServiceTrpc = router({
  list: publicProcedure.query(async () => {
    return finalizeTaskService.list();
  }),

  getById: publicProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      return finalizeTaskService.getById(input.id);
    }),

  create: publicProcedure
    .input(
      z.object({
        name: z.string(),
        description: z.string(),
        script: z.string(),
        tags: z.array(z.string()),
        baseDatasetId: z.number(),
        selectedFeatures: z.array(selectedFeatureSchema),
        rerunAutomatically: z.boolean().default(false),
      })
    )
    .mutation(async ({ input }) => {
      return finalizeTaskService.create(input);
    }),

  update: publicProcedure
    .input(
      z.object({
        id: z.number(),
        name: z.string().optional(),
        description: z.string().optional(),
        script: z.string().optional(),
        tags: z.array(z.string()).optional(),
        baseDatasetId: z.number().optional(),
        selectedFeatures: z.array(selectedFeatureSchema).optional(),
        rerunAutomatically: z.boolean().optional(),
      })
    )
    .mutation(async ({ input }) => {
      const { id, ...data } = input;
      return finalizeTaskService.update(id, data);
    }),

  delete: publicProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      return finalizeTaskService.delete(input.id);
    }),

  execute: publicProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      return finalizeTaskService.execute(input.id);
    }),

  createNewVersion: publicProcedure
    .input(
      z.object({
        frozenTaskId: z.number(),
        updates: z.object({
          name: z.string(),
          description: z.string(),
          script: z.string(),
          tags: z.array(z.string()),
          baseDatasetId: z.number(),
          selectedFeatures: z.array(selectedFeatureSchema),
          rerunAutomatically: z.boolean(),
        }),
      })
    )
    .mutation(async ({ input }) => {
      return finalizeTaskService.createNewVersion(
        input.frozenTaskId,
        input.updates
      );
    }),
});
