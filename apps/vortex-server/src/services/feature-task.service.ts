import { Repository } from 'typeorm';
import { AppDataSource } from '../data-source';
import { FeatureTask, InputColumnSpec } from '../entities/feature-task.entity';
import { RawDataset } from '../entities/raw-dataset.entity';
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { randomUUID } from 'crypto';
import { z } from 'zod';
import { publicProcedure, router } from '../utils/trpc';
import { configService } from './config.service';

export class FeatureTaskService {
  private featureTaskRepository: Repository<FeatureTask>;
  private rawDatasetRepository: Repository<RawDataset>;

  constructor() {
    this.featureTaskRepository = AppDataSource.getRepository(FeatureTask);
    this.rawDatasetRepository = AppDataSource.getRepository(RawDataset);
  }

  async list(): Promise<FeatureTask[]> {
    console.log('[FeatureTaskService] Finding all feature tasks');
    return this.featureTaskRepository.find({
      relations: ['inputDataset'],
      order: { createdAt: 'DESC' },
    });
  }

  async getById(id: number): Promise<FeatureTask | null> {
    console.log(`[FeatureTaskService] Finding feature task by id: ${id}`);
    return this.featureTaskRepository.findOne({
      where: { id },
      relations: ['inputDataset'],
    });
  }

  async create(data: {
    name: string;
    description: string;
    script: string;
    tags: string[];
    inputDatasetId: number;
    expectedColumns: InputColumnSpec[];
    rerunAutomatically: boolean;
  }): Promise<FeatureTask> {
    console.log(`[FeatureTaskService] Creating new feature task: ${data.name}`);

    // Verify the input dataset exists
    const inputDataset = await this.rawDatasetRepository.findOne({
      where: { id: data.inputDatasetId },
    });

    if (!inputDataset) {
      throw new Error(`Input dataset with id ${data.inputDatasetId} not found`);
    }

    const task = this.featureTaskRepository.create({
      ...data,
      status: 'draft',
    });

    return this.featureTaskRepository.save(task);
  }

  async update(
    id: number,
    data: Partial<{
      name: string;
      description: string;
      script: string;
      tags: string[];
      inputDatasetId: number;
      expectedColumns: InputColumnSpec[];
      rerunAutomatically: boolean;
    }>
  ): Promise<FeatureTask> {
    console.log(`[FeatureTaskService] Updating feature task ${id}`);

    const task = await this.featureTaskRepository.findOne({ where: { id } });
    if (!task) {
      throw new Error(`Feature task with id ${id} not found`);
    }

    if (task.status === 'frozen') {
      throw new Error('Cannot update a frozen feature task');
    }

    // If updating inputDatasetId, verify it exists
    if (data.inputDatasetId) {
      const inputDataset = await this.rawDatasetRepository.findOne({
        where: { id: data.inputDatasetId },
      });

      if (!inputDataset) {
        throw new Error(
          `Input dataset with id ${data.inputDatasetId} not found`
        );
      }
    }

    Object.assign(task, data);
    return this.featureTaskRepository.save(task);
  }

  async delete(id: number): Promise<void> {
    console.log(`[FeatureTaskService] Deleting feature task ${id}`);

    const task = await this.featureTaskRepository.findOne({ where: { id } });
    if (!task) {
      throw new Error(`Feature task with id ${id} not found`);
    }

    if (task.status === 'frozen') {
      throw new Error('Cannot delete a frozen feature task');
    }

    await this.featureTaskRepository.delete(id);
  }

  async createNewVersion(
    frozenTaskId: number,
    updates: {
      name: string;
      description: string;
      script: string;
      tags: string[];
      inputDatasetId: number;
      expectedColumns: InputColumnSpec[];
      rerunAutomatically: boolean;
    }
  ): Promise<FeatureTask> {
    console.log(
      `[FeatureTaskService] Creating new version from frozen feature task ${frozenTaskId}`
    );

    const frozenTask = await this.featureTaskRepository.findOne({
      where: { id: frozenTaskId },
    });

    if (!frozenTask) {
      throw new Error(`Feature task with id ${frozenTaskId} not found`);
    }

    if (frozenTask.status !== 'frozen') {
      throw new Error('Can only create new version from frozen feature tasks');
    }

    const newTask = this.featureTaskRepository.create({
      ...updates,
      version: frozenTask.version + 1,
      frozenFromTaskId: frozenTaskId,
      status: 'draft',
    });

    return this.featureTaskRepository.save(newTask);
  }

  async execute(id: number): Promise<FeatureTask> {
    console.log(`[FeatureTaskService] Executing feature task ${id}`);

    const task = await this.featureTaskRepository.findOne({
      where: { id },
      relations: ['inputDataset'],
    });

    if (!task) {
      throw new Error(`Feature task with id ${id} not found`);
    }

    // Set status to executing
    task.status = 'executing';
    task.error = null;
    task.executionOutput = null;
    await this.featureTaskRepository.save(task);

    try {
      // For re-execution of frozen tasks, we need to check if this was previously frozen
      // Find the most recent dataset from this task to determine if this is a re-execution
      const previousDataset = await this.rawDatasetRepository.findOne({
        where: { sourceTaskId: id, sourceType: 'feature' },
        order: { version: 'DESC' },
      });

      const isReExecution = previousDataset !== null;

      // Ensure datasets directory exists
      const config = configService.getConfig();
      const datasetsDir = configService.getDatasetsStorageDirectory();
      console.log(`📁 Datasets storage directory ensured: ${datasetsDir}`);
      console.log(`📁 Full config datasets:`, config?.datasets);

      // Only create directory if it doesn't exist - don't delete existing datasets!
      if (!fs.existsSync(datasetsDir)) {
        fs.mkdirSync(datasetsDir, { recursive: true });
      }

      const executionId = randomUUID();
      const outputFileName = `feature_${task.name.toLowerCase().replace(/\s+/g, '_')}_${executionId}`;

      // Validate input dataset columns
      await this.validateInputDataset(task);

      // Create script with dataset input
      const scriptContent = `
import pandas as pd
import json
import sys
import os
from pathlib import Path

# Set up paths
execution_id = "${executionId}"
datasets_dir = "${datasetsDir}"
input_dataset_path = "${task.inputDataset.filePath}"
output_path = os.path.join(datasets_dir, "${outputFileName}")

# Load input dataset
try:
    if input_dataset_path.endswith('.csv'):
        input_df = pd.read_csv(input_dataset_path)
    elif input_dataset_path.endswith('.json'):
        input_df = pd.read_json(input_dataset_path)
    elif input_dataset_path.endswith('.parquet'):
        input_df = pd.read_parquet(input_dataset_path)
    else:
        raise ValueError(f"Unsupported input format: {input_dataset_path}")
    
    print(f"✅ Loaded input dataset: {input_df.shape[0]} rows, {input_df.shape[1]} columns")
    
    # Validate expected columns
    expected_columns = ${JSON.stringify(task.expectedColumns).replace(/"/g, "'").replace(/true/g, 'True').replace(/false/g, 'False')}
    for col_spec in expected_columns:
        col_name = col_spec['name']
        if col_spec['required'] and col_name not in input_df.columns:
            raise ValueError(f"Required column '{col_name}' not found in input dataset")
    
    print(f"✅ Column validation passed")
    
except Exception as e:
    print(f"❌ Error loading or validating input dataset: {str(e)}")
    sys.exit(1)

# User's feature engineering script
try:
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

# Save the result
try:
    if 'output_df' not in locals():
        raise ValueError("Script must define 'output_df' variable with the result DataFrame")
    
    if not isinstance(output_df, pd.DataFrame):
        raise ValueError("'output_df' must be a pandas DataFrame")
    
    # Only save new columns (features that weren't in the input dataset)
    original_columns = set(input_df.columns)
    new_columns = [col for col in output_df.columns if col not in original_columns]
    
    if not new_columns:
        raise ValueError("No new features were created. The output DataFrame must contain at least one new column not present in the input dataset.")
    
    # Create a DataFrame with only the new features
    features_only_df = output_df[new_columns].copy()
    
    # Save as CSV
    output_csv = output_path + ".csv"
    features_only_df.to_csv(output_csv, index=False)
    
    print(f"✅ New features saved: {output_csv}")
    print(f"📊 Features shape: {features_only_df.shape[0]} rows, {features_only_df.shape[1]} columns")
    print(f"🎯 New features created: {', '.join(new_columns)}")
    
    # Print column info for new features
    print("📋 New feature columns:")
    for col in new_columns:
        print(f"  - {col}: {features_only_df[col].dtype}")
        
except Exception as e:
    print(f"❌ Error saving results: {str(e)}")
    import traceback
    traceback.print_exc()
    sys.exit(1)

print("🎉 Feature engineering completed successfully!")
`;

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
            this.featureTaskRepository.save(task);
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

      // Find the generated CSV file
      const resultFilePath = path.join(datasetsDir, `${outputFileName}.csv`);

      if (!fs.existsSync(resultFilePath)) {
        throw new Error('No output CSV file was generated');
      }

      const format = 'csv';

      const fileStats = fs.statSync(resultFilePath);

      // Parse metadata from output
      const metadata = this.parseMetadataFromOutput(output.stdout);
      const schema = this.parseSchemaFromOutput(output.stdout);

      // Create or update dataset
      let dataset: RawDataset;
      let newVersion = 1;

      if (isReExecution && previousDataset) {
        // Compare with previous results
        const hasChanges = await this.compareFeatureResults(previousDataset, {
          filePath: resultFilePath,
          fileSize: fileStats.size,
          metadata,
          schema,
        });

        if (hasChanges) {
          // Create new version
          newVersion = previousDataset.version + 1;
          dataset = this.rawDatasetRepository.create({
            name: `${task.name}_v${newVersion}`,
            description: `Feature engineering results (version ${newVersion}) - ${task.description}`,
            tags: task.tags,
            status: 'completed',
            metadata,
            schema,
            format,
            filePath: resultFilePath,
            executionTime,
            fileSize: fileStats.size,
            sourceTaskId: task.id,
            sourceType: 'feature',
            version: newVersion,
            previousDatasetId: previousDataset.id,
          });
        } else {
          // No changes, don't create new dataset
          console.log(
            `[FeatureTaskService] No changes detected, keeping existing dataset ${previousDataset.id}`
          );
          dataset = previousDataset;
        }
      } else {
        // First execution or no previous dataset
        dataset = this.rawDatasetRepository.create({
          name: `${task.name}_v${newVersion}`,
          description: `Feature engineering results - ${task.description}`,
          tags: task.tags,
          status: 'completed',
          metadata,
          schema,
          format,
          filePath: resultFilePath,
          executionTime,
          fileSize: fileStats.size,
          sourceTaskId: task.id,
          sourceType: 'feature',
          version: newVersion,
          previousDatasetId: null,
        });
      }

      if (!isReExecution || newVersion > 1) {
        await this.rawDatasetRepository.save(dataset);
        console.log(
          `[FeatureTaskService] Feature task ${task.id} completed and frozen, dataset ${dataset.id} created`
        );
      }

      // Mark task as frozen
      task.status = 'frozen';
      task.executionOutput = output.stdout;
      await this.featureTaskRepository.save(task);

      // Trigger automatic finalize task reruns if this feature dataset is used as input
      if (!isReExecution || newVersion > 1) {
        try {
          const { FinalizeTaskService } = await import(
            './finalize-task.service'
          );
          const finalizeTaskService = new FinalizeTaskService();
          await finalizeTaskService.triggerAutomaticRerun(dataset.id);
        } catch (error) {
          console.warn(
            '[FeatureTaskService] Failed to trigger automatic finalize task reruns:',
            error
          );
        }
      }

      // Clean up script file
      try {
        fs.unlinkSync(scriptPath);
      } catch (err) {
        console.warn('Failed to clean up script file:', err);
      }

      return task;
    } catch (error: any) {
      console.log(
        `[FeatureTaskService] Error in execute for id ${id}:`,
        error.message
      );

      // Mark task as error
      task.status = 'error';
      task.error = error.message;
      await this.featureTaskRepository.save(task);

      throw error;
    }
  }

  private async validateInputDataset(task: FeatureTask): Promise<void> {
    // This would typically validate the dataset schema against expected columns
    // For now, we'll rely on the Python script to do the validation
    return;
  }

  private parseMetadataFromOutput(output: string): Record<string, any> {
    const metadata: Record<string, any> = {};

    // Extract shape information - look for "Features shape:" for feature tasks
    const shapeMatch =
      output.match(/Features shape: (\d+) rows, (\d+) columns/) ||
      output.match(/Output shape: (\d+) rows, (\d+) columns/);
    if (shapeMatch) {
      metadata.rows = parseInt(shapeMatch[1]);
      metadata.columns = parseInt(shapeMatch[2]);
    }

    return metadata;
  }

  private parseSchemaFromOutput(output: string): Record<string, string> {
    const schema: Record<string, string> = {};

    // Extract column information - look for either "Output columns:" or "New feature columns:"
    const columnSection =
      output.split('📋 New feature columns:')[1] ||
      output.split('📋 Output columns:')[1];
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

  private async compareFeatureResults(
    previousDataset: RawDataset,
    newResult: {
      filePath: string;
      fileSize: number;
      metadata: Record<string, any> | null;
      schema: Record<string, string> | null;
    }
  ): Promise<boolean> {
    // Compare file sizes
    if (previousDataset.fileSize !== newResult.fileSize) {
      console.log(
        `[FeatureTaskService] File size changed: ${previousDataset.fileSize} -> ${newResult.fileSize}`
      );
      return true;
    }

    // Compare metadata
    if (
      JSON.stringify(previousDataset.metadata) !==
      JSON.stringify(newResult.metadata)
    ) {
      console.log('[FeatureTaskService] Metadata changed');
      return true;
    }

    // Compare schema
    if (
      JSON.stringify(previousDataset.schema) !==
      JSON.stringify(newResult.schema)
    ) {
      console.log('[FeatureTaskService] Schema changed');
      return true;
    }

    return false;
  }

  // Method to trigger automatic re-execution when input dataset changes
  async triggerAutomaticRerun(inputDatasetId: number): Promise<void> {
    console.log(
      `[FeatureTaskService] Checking for automatic reruns for dataset ${inputDatasetId}`
    );

    const tasksToRerun = await this.featureTaskRepository.find({
      where: {
        inputDatasetId,
        rerunAutomatically: true,
        status: 'frozen',
      },
    });

    console.log(
      `[FeatureTaskService] Found ${tasksToRerun.length} feature tasks to rerun for dataset ${inputDatasetId}`
    );

    for (const task of tasksToRerun) {
      console.log(
        `[FeatureTaskService] Automatically re-executing feature task ${task.id} (${task.name})`
      );
      try {
        // Before re-executing, check if there's a newer version of the input dataset
        // and update the task to use the latest version
        await this.updateToLatestInputDataset(task);

        await this.execute(task.id);
      } catch (error) {
        console.error(
          `[FeatureTaskService] Failed to auto-rerun task ${task.id}:`,
          error
        );
      }
    }
  }

  // Helper method to update a feature task to use the latest version of its input dataset
  private async updateToLatestInputDataset(task: FeatureTask): Promise<void> {
    try {
      // Find the source task that created the current input dataset
      const currentInputDataset = await this.rawDatasetRepository.findOne({
        where: { id: task.inputDatasetId },
      });

      if (!currentInputDataset) {
        console.warn(
          `[FeatureTaskService] Input dataset ${task.inputDatasetId} not found for task ${task.id}`
        );
        return;
      }

      // Find the latest version of datasets from the same source task
      const latestDataset = await this.rawDatasetRepository.findOne({
        where: {
          sourceTaskId: currentInputDataset.sourceTaskId,
          sourceType: currentInputDataset.sourceType,
          status: 'completed',
        },
        order: { version: 'DESC' },
      });

      if (latestDataset && latestDataset.id !== task.inputDatasetId) {
        console.log(
          `[FeatureTaskService] Updating feature task ${task.id} input dataset from ${task.inputDatasetId} to ${latestDataset.id} (latest version)`
        );

        // Update the task to use the latest dataset
        await this.featureTaskRepository.update(task.id, {
          inputDatasetId: latestDataset.id,
        });

        // Update the in-memory task object as well
        task.inputDatasetId = latestDataset.id;
      }
    } catch (error) {
      console.warn(
        `[FeatureTaskService] Failed to update input dataset for task ${task.id}:`,
        error
      );
      // Don't throw - we can still try to execute with the old dataset
    }
  }
}

// Input column spec schema
const inputColumnSpecSchema = z.object({
  name: z.string(),
  type: z.enum(['string', 'number', 'boolean', 'date']),
  required: z.boolean(),
  description: z.string().optional(),
});

// tRPC service endpoints
const featureTaskService = new FeatureTaskService();

export const featureTaskServiceTrpc = router({
  list: publicProcedure.query(async () => {
    return featureTaskService.list();
  }),

  getById: publicProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      return featureTaskService.getById(input.id);
    }),

  create: publicProcedure
    .input(
      z.object({
        name: z.string(),
        description: z.string(),
        script: z.string(),
        tags: z.array(z.string()),
        inputDatasetId: z.number(),
        expectedColumns: z.array(inputColumnSpecSchema),
        rerunAutomatically: z.boolean().default(false),
      })
    )
    .mutation(async ({ input }) => {
      return featureTaskService.create(input);
    }),

  update: publicProcedure
    .input(
      z.object({
        id: z.number(),
        name: z.string().optional(),
        description: z.string().optional(),
        script: z.string().optional(),
        tags: z.array(z.string()).optional(),
        inputDatasetId: z.number().optional(),
        expectedColumns: z.array(inputColumnSpecSchema).optional(),
        rerunAutomatically: z.boolean().optional(),
      })
    )
    .mutation(async ({ input }) => {
      const { id, ...data } = input;
      return featureTaskService.update(id, data);
    }),

  delete: publicProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      return featureTaskService.delete(input.id);
    }),

  execute: publicProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      return featureTaskService.execute(input.id);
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
          inputDatasetId: z.number(),
          expectedColumns: z.array(inputColumnSpecSchema),
          rerunAutomatically: z.boolean(),
        }),
      })
    )
    .mutation(async ({ input }) => {
      return featureTaskService.createNewVersion(
        input.frozenTaskId,
        input.updates
      );
    }),
});
