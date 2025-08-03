import { AppDataSource } from '../data-source';
import { DatasetGenerationTask } from '../entities/dataset-generation-task.entity';
import { RawDataset } from '../entities/raw-dataset.entity';
import { spawn } from 'child_process';
import { promises as fs } from 'fs';
import path from 'path';
import { configService } from './config.service';
import { z } from 'zod';
import { publicProcedure } from '../utils/trpc';

export class DatasetGenerationTaskService {
  private repository = AppDataSource.getRepository(DatasetGenerationTask);
  private rawDatasetRepository = AppDataSource.getRepository(RawDataset);

  private async loadGeneratedDatasets(
    task: DatasetGenerationTask
  ): Promise<void> {
    try {
      const datasets = await this.rawDatasetRepository.find({
        where: {
          sourceTaskId: task.id,
          sourceType: 'generation',
        },
      });

      // Assign the loaded datasets to the generatedDatasets property
      (task as any).generatedDatasets = datasets;
    } catch (error) {
      console.error(
        `[DatasetGenerationTaskService] Error loading generated datasets for task ${task.id}:`,
        error
      );
      // Set empty array if error occurs
      (task as any).generatedDatasets = [];
    }
  }

  /**
   * Validate dataset format against configuration
   */
  private validateDatasetFormat(format: string): boolean {
    const allowedFormats = configService.getDatasetsConfig().allowedFormats;
    return allowedFormats.includes(format.toLowerCase());
  }

  /**
   * Parse file size string to bytes
   */
  private parseFileSize(sizeStr: string): number {
    const units: Record<string, number> = {
      B: 1,
      KB: 1024,
      MB: 1024 * 1024,
      GB: 1024 * 1024 * 1024,
      TB: 1024 * 1024 * 1024 * 1024,
    };

    const match = sizeStr.match(/^(\d+(?:\.\d+)?)\s*(B|KB|MB|GB|TB)$/i);
    if (!match) {
      throw new Error(`Invalid file size format: ${sizeStr}`);
    }

    const [, size, unit] = match;
    return parseFloat(size) * units[unit.toUpperCase()];
  }

  /**
   * Check if file size exceeds configured maximum
   */
  private validateFileSize(fileSizeBytes: number): boolean {
    const maxFileSizeStr = configService.getDatasetsConfig().maxFileSize;
    const maxFileSizeBytes = this.parseFileSize(maxFileSizeStr);
    return fileSizeBytes <= maxFileSizeBytes;
  }

  /**
   * Compare dataset results to determine if they're different
   */
  private async compareDatasetResults(
    existingDataset: RawDataset,
    newResult: {
      name: string;
      description: string;
      tags: string[];
      metadata: Record<string, any>;
      schema: Record<string, string>;
      format: string;
      filePath: string;
      fileSize: number;
      executionTime: number;
    }
  ): Promise<boolean> {
    try {
      // Compare basic metadata first
      if (
        existingDataset.name !== newResult.name ||
        existingDataset.description !== newResult.description ||
        existingDataset.format !== newResult.format ||
        existingDataset.fileSize !== newResult.fileSize
      ) {
        return true;
      }

      // Compare tags (order-independent)
      const existingTags = [...(existingDataset.tags || [])].sort();
      const newTags = [...(newResult.tags || [])].sort();
      if (JSON.stringify(existingTags) !== JSON.stringify(newTags)) {
        return true;
      }

      // Compare schema
      if (
        JSON.stringify(existingDataset.schema) !==
        JSON.stringify(newResult.schema)
      ) {
        return true;
      }

      // For deeper comparison, we could compare file hashes
      // But for now, we'll rely on file size and metadata
      // TODO: Add file hash comparison for more robust detection

      return false; // Results appear to be the same
    } catch (error) {
      console.warn(
        '[DatasetGenerationTaskService] Error comparing datasets, assuming different:',
        error
      );
      return true; // If we can't compare, assume they're different
    }
  }

  /**
   * Ensure datasets storage directory exists
   */
  private async ensureStorageDirectory(): Promise<void> {
    const storageDir = configService.getDatasetsStorageDirectory();
    try {
      await fs.mkdir(storageDir, { recursive: true });
      console.log(`📁 Datasets storage directory ensured: ${storageDir}`);
    } catch (error) {
      throw new Error(
        `Failed to create datasets storage directory: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  async create(data: {
    name: string;
    description: string;
    script: string;
    tags?: string[];
  }): Promise<DatasetGenerationTask> {
    try {
      console.log(
        '[DatasetGenerationTaskService] Creating new task:',
        data.name
      );
      const task = this.repository.create({
        ...data,
        tags: data.tags || [],
        status: 'draft',
      });
      return await this.repository.save(task);
    } catch (error) {
      console.error('[DatasetGenerationTaskService] Error in create:', error);
      throw error;
    }
  }

  async findAll(): Promise<DatasetGenerationTask[]> {
    try {
      console.log('[DatasetGenerationTaskService] Finding all tasks');
      const tasks = await this.repository.find({
        order: { createdAt: 'DESC' },
      });

      // Manually load generated datasets for each task
      for (const task of tasks) {
        await this.loadGeneratedDatasets(task);
      }

      return tasks;
    } catch (error) {
      console.error('[DatasetGenerationTaskService] Error in findAll:', error);
      throw error;
    }
  }

  async findById(id: number): Promise<DatasetGenerationTask | null> {
    try {
      console.log(`[DatasetGenerationTaskService] Finding task by id: ${id}`);
      const task = await this.repository.findOne({
        where: { id },
      });

      if (task) {
        await this.loadGeneratedDatasets(task);
      }

      return task;
    } catch (error) {
      console.error(
        `[DatasetGenerationTaskService] Error in findById for id ${id}:`,
        error
      );
      throw error;
    }
  }

  async update(
    id: number,
    data: Partial<{
      name: string;
      description: string;
      script: string;
      tags: string[];
    }>
  ): Promise<DatasetGenerationTask | null> {
    try {
      console.log(`[DatasetGenerationTaskService] Updating task ${id}`);

      const task = await this.findById(id);
      if (!task) {
        throw new Error('Task not found');
      }

      // If task is frozen, create a new version instead of updating
      if (task.status === 'frozen') {
        console.log(
          `[DatasetGenerationTaskService] Task ${id} is frozen, creating new version`
        );
        return await this.createNewVersion(task, data);
      }

      await this.repository.update(id, data);
      return await this.findById(id);
    } catch (error) {
      console.error(
        `[DatasetGenerationTaskService] Error in update for id ${id}:`,
        error
      );
      throw error;
    }
  }

  async createNewVersion(
    frozenTask: DatasetGenerationTask,
    updates: Partial<{
      name: string;
      description: string;
      script: string;
      tags: string[];
    }>
  ): Promise<DatasetGenerationTask> {
    try {
      console.log(
        `[DatasetGenerationTaskService] Creating new version from frozen task ${frozenTask.id}`
      );

      const newTask = this.repository.create({
        name: updates.name || frozenTask.name,
        description: updates.description || frozenTask.description,
        script: updates.script || frozenTask.script,
        tags: updates.tags || frozenTask.tags,
        status: 'draft',
        version: frozenTask.version + 1,
        frozenFromTaskId: frozenTask.id,
      });

      return await this.repository.save(newTask);
    } catch (error) {
      console.error(
        '[DatasetGenerationTaskService] Error in createNewVersion:',
        error
      );
      throw error;
    }
  }

  async delete(id: number): Promise<void> {
    try {
      console.log(`[DatasetGenerationTaskService] Deleting task ${id}`);

      const task = await this.findById(id);
      if (!task) {
        throw new Error('Task not found');
      }

      // Don't allow deletion of frozen tasks that have generated datasets
      if (
        task.status === 'frozen' &&
        task.generatedDatasets &&
        task.generatedDatasets.length > 0
      ) {
        throw new Error('Cannot delete frozen task with generated datasets');
      }

      await this.repository.delete(id);
    } catch (error) {
      console.error(
        `[DatasetGenerationTaskService] Error in delete for id ${id}:`,
        error
      );
      throw error;
    }
  }

  async execute(id: number): Promise<RawDataset> {
    try {
      console.log(`[DatasetGenerationTaskService] Executing task ${id}`);

      const task = await this.findById(id);
      if (!task) {
        throw new Error('Task not found');
      }

      if (task.status === 'executing') {
        throw new Error('Task is already being executed');
      }

      const isReExecution = task.status === 'frozen';

      // Ensure storage directory exists
      await this.ensureStorageDirectory();

      // Update status to executing
      await this.repository.update(id, {
        status: 'executing',
        error: null,
        executionOutput: null, // Clear previous output
      });

      try {
        const result = await this.executeDatasetScript(task);

        let dataset: RawDataset;
        let datasetVersion = 1;
        let previousDatasetId: number | null = null;

        if (isReExecution) {
          // For re-execution, find the latest dataset from this task
          const existingDatasets = await this.rawDatasetRepository.find({
            where: { sourceTaskId: task.id, status: 'completed' },
            order: { version: 'DESC' },
          });

          if (existingDatasets.length > 0) {
            const latestDataset = existingDatasets[0];

            // Compare the results to see if they're different
            const resultsAreDifferent = await this.compareDatasetResults(
              latestDataset,
              result
            );

            if (resultsAreDifferent) {
              console.log(
                `[DatasetGenerationTaskService] Re-execution produced different results, creating new version`
              );
              datasetVersion = latestDataset.version + 1;
              previousDatasetId = latestDataset.id;
            } else {
              console.log(
                `[DatasetGenerationTaskService] Re-execution produced identical results, returning existing dataset`
              );
              // Results are identical, return the existing dataset
              await this.repository.update(id, {
                status: 'frozen',
                error: null,
              });
              return latestDataset;
            }
          }
        }

        // Create the raw dataset (new or versioned)
        dataset = await this.rawDatasetRepository.save({
          name: result.name,
          description: result.description,
          tags: result.tags,
          status: 'completed',
          metadata: result.metadata,
          schema: result.schema,
          format: result.format,
          filePath: result.filePath,
          fileSize: result.fileSize,
          executionTime: result.executionTime,
          sourceTaskId: task.id,
          version: datasetVersion,
          previousDatasetId: previousDatasetId,
        });

        // Freeze the task and mark as completed (or keep frozen if re-execution)
        await this.repository.update(id, {
          status: 'frozen',
          error: null,
        });

        const versionText =
          datasetVersion > 1 ? ` (version ${datasetVersion})` : '';
        console.log(
          `[DatasetGenerationTaskService] Task ${id} completed, dataset ${dataset.id}${versionText} created`
        );

        // Trigger automatic feature task reruns if this dataset is used as input
        try {
          const { FeatureTaskService } = await import('./feature-task.service');
          const featureTaskService = new FeatureTaskService();

          // For new versions, we need to find feature tasks that reference the original dataset
          // and any previous versions of this dataset
          const datasetIdsToCheck: number[] = [dataset.id];

          if (previousDatasetId) {
            // This is a new version, so check for feature tasks using the previous version
            datasetIdsToCheck.push(previousDatasetId);

            // Also find all datasets from the same source task to catch any feature tasks
            // that might be using other versions
            const allVersions = await this.rawDatasetRepository.find({
              where: { sourceTaskId: task.id },
              select: ['id'],
            });
            allVersions.forEach(ds => {
              if (!datasetIdsToCheck.includes(ds.id)) {
                datasetIdsToCheck.push(ds.id);
              }
            });
          }

          // Trigger reruns for all relevant dataset IDs
          for (const datasetId of datasetIdsToCheck) {
            await featureTaskService.triggerAutomaticRerun(datasetId);
          }
        } catch (error) {
          console.warn(
            '[DatasetGenerationTaskService] Failed to trigger automatic feature task reruns:',
            error
          );
        }

        // Trigger automatic finalize task reruns if this dataset is used as input
        try {
          const { FinalizeTaskService } = await import(
            './finalize-task.service'
          );
          const finalizeTaskService = new FinalizeTaskService();

          // Trigger reruns for all relevant dataset IDs (same logic as feature tasks)
          const datasetIdsToCheck: number[] = [dataset.id];

          if (previousDatasetId) {
            datasetIdsToCheck.push(previousDatasetId);

            const allVersions = await this.rawDatasetRepository.find({
              where: { sourceTaskId: task.id },
              select: ['id'],
            });
            allVersions.forEach(ds => {
              if (!datasetIdsToCheck.includes(ds.id)) {
                datasetIdsToCheck.push(ds.id);
              }
            });
          }

          for (const datasetId of datasetIdsToCheck) {
            await finalizeTaskService.triggerAutomaticRerun(datasetId);
          }
        } catch (error) {
          console.warn(
            '[DatasetGenerationTaskService] Failed to trigger automatic finalize task reruns:',
            error
          );
        }

        return dataset;
      } catch (error) {
        // Update with error
        await this.repository.update(id, {
          status: isReExecution ? 'frozen' : 'error', // Keep frozen status if it was a re-execution
          error: error instanceof Error ? error.message : 'Unknown error',
        });
        throw error;
      }
    } catch (error) {
      console.error(
        `[DatasetGenerationTaskService] Error in execute for id ${id}:`,
        error
      );
      throw error;
    }
  }

  private async executeDatasetScript(task: DatasetGenerationTask): Promise<{
    name: string;
    description: string;
    tags: string[];
    metadata: Record<string, any>;
    schema: Record<string, string>;
    format: string;
    filePath: string;
    fileSize: number;
    executionTime: number;
  }> {
    const workingDirectory = configService.getWorkingDirectory();
    const executionTimeout = configService.getExecutionTimeout();
    const datasetsStorageDirectory =
      configService.getDatasetsStorageDirectory();
    const startTime = Date.now();

    // Create a unique directory for this task execution
    const executionId = `task_${task.id}_${Date.now()}`;
    const executionDir = path.join(datasetsStorageDirectory, executionId);

    await fs.mkdir(executionDir, { recursive: true });

    // Create the execution script that imports vortex_dataset and runs user code
    const executionScript = `
import sys
import json
import os
from pathlib import Path

# Add the project directory to Python path so we can import vortex_dataset
sys.path.insert(0, '${workingDirectory}')

# Store original print for system messages
original_print = print

# Enhanced print function for real-time output tracking
def vortex_print(*args, **kwargs):
    output = ' '.join(str(arg) for arg in args)
    original_print(f"VORTEX_OUTPUT:{output}", flush=True)

# Replace built-in print with our enhanced version in user code
print = vortex_print

try:
    original_print("VORTEX_STATUS:Importing modules...", flush=True)
    from vortex_dataset import RawDataset
    
    original_print("VORTEX_STATUS:Starting script execution...", flush=True)
    
    # User's script code
    def execute_user_script():
        original_print("VORTEX_STATUS:Executing user script...", flush=True)
${task.script
  .split('\n')
  .map(line => '        ' + line)
  .join('\n')}
    
    # Execute the user script
    result = execute_user_script()
    
    original_print("VORTEX_STATUS:Validating result...", flush=True)
    # Validate that result is a RawDataset instance
    if not isinstance(result, RawDataset):
        raise ValueError(f"Script must return a RawDataset instance, got {type(result)}")
    
    original_print("VORTEX_STATUS:Saving dataset...", flush=True)
    # Generate filename based on dataset name and timestamp
    filename = f"{result.name}_${executionId}"
    output_path = Path("${executionDir}") / filename
    
    # Save the data
    actual_file_path = result.save_data(output_path)
    
    original_print("VORTEX_STATUS:Getting file information...", flush=True)
    # Get file size
    file_size = os.path.getsize(actual_file_path)
    
    # Prepare result metadata
    execution_result = {
        "success": True,
        "name": result.name,
        "description": result.description,
        "tags": result.tags,
        "metadata": result.to_dict(),
        "file_path": actual_file_path,
        "file_size": file_size
    }
    
    original_print("VORTEX_STATUS:Dataset generation completed!", flush=True)
    # Output the result as JSON for the parent process to parse
    original_print("VORTEX_RESULT_START", flush=True)
    original_print(json.dumps(execution_result), flush=True)
    original_print("VORTEX_RESULT_END", flush=True)
    
except Exception as e:
    import traceback
    original_print(f"VORTEX_STATUS:Error occurred: {str(e)}", flush=True)
    error_result = {
        "success": False,
        "error": str(e),
        "traceback": traceback.format_exc()
    }
    original_print("VORTEX_RESULT_START", flush=True)
    original_print(json.dumps(error_result), flush=True)
    original_print("VORTEX_RESULT_END", flush=True)
    sys.exit(1)
`;

    const scriptPath = path.join(executionDir, 'execute.py');
    await fs.writeFile(scriptPath, executionScript);

    return new Promise((resolve, reject) => {
      const pythonExecutable = configService.getPythonExecutable();
      const child = spawn(pythonExecutable, [scriptPath], {
        cwd: workingDirectory,
        timeout: executionTimeout,
      });

      let stdout = '';
      let stderr = '';
      let executionOutput = '';

      child.stdout.on('data', async data => {
        const output = data.toString();
        stdout += output;

        // Extract real-time output and status messages
        const lines = output.split('\n');
        for (const line of lines) {
          if (line.startsWith('VORTEX_OUTPUT:')) {
            const userOutput = line.replace('VORTEX_OUTPUT:', '');
            executionOutput += userOutput + '\n';

            // Update task with real-time output
            try {
              await this.repository.update(task.id, {
                executionOutput: executionOutput.trim(),
              });
            } catch (updateError) {
              console.warn('Failed to update execution output:', updateError);
            }
          } else if (line.startsWith('VORTEX_STATUS:')) {
            const statusMessage = line.replace('VORTEX_STATUS:', '');
            executionOutput += `[STATUS] ${statusMessage}\n`;

            // Update task with status
            try {
              await this.repository.update(task.id, {
                executionOutput: executionOutput.trim(),
              });
            } catch (updateError) {
              console.warn('Failed to update execution output:', updateError);
            }
          }
        }
      });

      child.stderr.on('data', async data => {
        const errorOutput = data.toString();
        stderr += errorOutput;
        executionOutput += `[ERROR] ${errorOutput}`;

        // Update task with error output
        try {
          await this.repository.update(task.id, {
            executionOutput: executionOutput.trim(),
          });
        } catch (updateError) {
          console.warn('Failed to update execution output:', updateError);
        }
      });

      child.on('close', async code => {
        const executionTime = (Date.now() - startTime) / 1000;

        try {
          // Parse the result from stdout
          const resultMatch = stdout.match(
            /VORTEX_RESULT_START\n([\s\S]*)\nVORTEX_RESULT_END/
          );

          if (!resultMatch) {
            throw new Error(
              `No result found. stdout: ${stdout}, stderr: ${stderr}`
            );
          }

          const result = JSON.parse(resultMatch[1]);

          if (!result.success) {
            throw new Error(result.error || 'Script execution failed');
          }

          const metadata = result.metadata;

          // Validate format against configuration
          if (!this.validateDatasetFormat(metadata.format)) {
            throw new Error(
              `Dataset format '${metadata.format}' is not allowed. Allowed formats: ${configService.getDatasetsConfig().allowedFormats.join(', ')}`
            );
          }

          // Validate file size against configuration
          if (!this.validateFileSize(result.file_size)) {
            const maxSize = configService.getDatasetsConfig().maxFileSize;
            throw new Error(
              `Dataset file size (${result.file_size} bytes) exceeds maximum allowed size (${maxSize})`
            );
          }

          resolve({
            name: result.name,
            description: result.description,
            tags: result.tags,
            metadata: metadata.metadata,
            schema: metadata.schema,
            format: metadata.format,
            filePath: result.file_path,
            fileSize: result.file_size,
            executionTime,
          });
        } catch (error) {
          // Clean up execution directory on error
          try {
            await fs.rmdir(executionDir, { recursive: true });
          } catch (cleanupError) {
            console.warn(
              'Failed to cleanup execution directory:',
              cleanupError
            );
          }

          reject(
            new Error(
              `Script execution failed: ${error instanceof Error ? error.message : 'Unknown error'}\nstderr: ${stderr}`
            )
          );
        }
      });

      child.on('error', async error => {
        // Clean up execution directory on error
        try {
          await fs.rmdir(executionDir, { recursive: true });
        } catch (cleanupError) {
          console.warn('Failed to cleanup execution directory:', cleanupError);
        }

        reject(new Error(`Failed to start Python process: ${error.message}`));
      });
    });
  }
}

export const datasetGenerationTaskService = new DatasetGenerationTaskService();

// tRPC procedures
export const datasetGenerationTaskServiceTrpc = {
  list: publicProcedure
    .output(
      z.array(
        z.object({
          id: z.number(),
          name: z.string(),
          description: z.string(),
          script: z.string(),
          tags: z.array(z.string()),
          status: z.enum([
            'draft',
            'executing',
            'completed',
            'error',
            'frozen',
          ]),
          error: z.string().nullable(),
          executionOutput: z.string().nullable(),
          version: z.number(),
          frozenFromTaskId: z.number().nullable(),
          generatedDatasets: z.array(
            z.object({
              id: z.number(),
              name: z.string(),
              status: z.enum(['completed', 'error']),
              createdAt: z.date(),
            })
          ),
          createdAt: z.date(),
          updatedAt: z.date(),
        })
      )
    )
    .query(() => datasetGenerationTaskService.findAll()),

  getById: publicProcedure
    .input(z.object({ id: z.number() }))
    .output(
      z
        .object({
          id: z.number(),
          name: z.string(),
          description: z.string(),
          script: z.string(),
          tags: z.array(z.string()),
          status: z.enum([
            'draft',
            'executing',
            'completed',
            'error',
            'frozen',
          ]),
          error: z.string().nullable(),
          executionOutput: z.string().nullable(),
          version: z.number(),
          frozenFromTaskId: z.number().nullable(),
          generatedDatasets: z.array(
            z.object({
              id: z.number(),
              name: z.string(),
              status: z.enum(['completed', 'error']),
              createdAt: z.date(),
            })
          ),
          createdAt: z.date(),
          updatedAt: z.date(),
        })
        .nullable()
    )
    .query(async ({ input }) =>
      datasetGenerationTaskService.findById(input.id)
    ),

  create: publicProcedure
    .input(
      z.object({
        name: z.string().min(1),
        description: z.string(),
        script: z.string().min(1),
        tags: z.array(z.string()).optional(),
      })
    )
    .output(
      z.object({
        id: z.number(),
        name: z.string(),
        description: z.string(),
        script: z.string(),
        tags: z.array(z.string()),
        status: z.enum(['draft', 'executing', 'completed', 'error', 'frozen']),
        error: z.string().nullable(),
        executionOutput: z.string().nullable(),
        version: z.number(),
        frozenFromTaskId: z.number().nullable(),
        createdAt: z.date(),
        updatedAt: z.date(),
      })
    )
    .mutation(async ({ input }) => datasetGenerationTaskService.create(input)),

  update: publicProcedure
    .input(
      z.object({
        id: z.number(),
        name: z.string().optional(),
        description: z.string().optional(),
        script: z.string().optional(),
        tags: z.array(z.string()).optional(),
      })
    )
    .output(
      z
        .object({
          id: z.number(),
          name: z.string(),
          description: z.string(),
          script: z.string(),
          tags: z.array(z.string()),
          status: z.enum([
            'draft',
            'executing',
            'completed',
            'error',
            'frozen',
          ]),
          error: z.string().nullable(),
          executionOutput: z.string().nullable(),
          version: z.number(),
          frozenFromTaskId: z.number().nullable(),
          createdAt: z.date(),
          updatedAt: z.date(),
        })
        .nullable()
    )
    .mutation(async ({ input }) => {
      const { id, ...data } = input;
      return datasetGenerationTaskService.update(id, data);
    }),

  execute: publicProcedure
    .input(z.object({ id: z.number() }))
    .output(
      z.object({
        success: z.boolean(),
        datasetId: z.number(),
        message: z.string(),
      })
    )
    .mutation(async ({ input }) => {
      const dataset = await datasetGenerationTaskService.execute(input.id);
      return {
        success: true,
        datasetId: dataset.id,
        message: `Dataset ${dataset.name} created successfully`,
      };
    }),

  delete: publicProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await datasetGenerationTaskService.delete(input.id);
      return { success: true };
    }),

  createNewVersion: publicProcedure
    .input(
      z.object({
        frozenTaskId: z.number(),
        updates: z
          .object({
            name: z.string().optional(),
            description: z.string().optional(),
            script: z.string().optional(),
            tags: z.array(z.string()).optional(),
          })
          .optional(),
      })
    )
    .output(
      z.object({
        id: z.number(),
        name: z.string(),
        description: z.string(),
        script: z.string(),
        tags: z.array(z.string()),
        status: z.enum(['draft', 'executing', 'completed', 'error', 'frozen']),
        error: z.string().nullable(),
        executionOutput: z.string().nullable(),
        version: z.number(),
        frozenFromTaskId: z.number().nullable(),
        createdAt: z.date(),
        updatedAt: z.date(),
      })
    )
    .mutation(async ({ input }) => {
      const frozenTask = await datasetGenerationTaskService.findById(
        input.frozenTaskId
      );
      if (!frozenTask) {
        throw new Error('Frozen task not found');
      }
      if (frozenTask.status !== 'frozen') {
        throw new Error('Can only create new version from frozen tasks');
      }
      return datasetGenerationTaskService.createNewVersion(
        frozenTask,
        input.updates || {}
      );
    }),
};
