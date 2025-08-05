import { In } from 'typeorm';
import { AppDataSource } from '../data-source';
import { DatasetTask, InputDatasetDependency } from '../entities/dataset-task.entity';
import { RawDataset } from '../entities/raw-dataset.entity';
import { spawn } from 'child_process';
import { promises as fs } from 'fs';
import path from 'path';
import { z } from 'zod';
import { observable } from '@trpc/server/observable';
import { publicProcedure } from '../utils/trpc';
import { configService } from './config.service';
import { datasetTaskEventEmitter } from '../utils/event-emitter';

// Helper function to emit real-time events and persist execution output
async function emitAndPersistTaskExecutionEvent(
  taskId: number,
  type: 'status' | 'output' | 'error' | 'completed',
  data?: {
    status?: 'executing' | 'completed' | 'error';
    output?: string;
    error?: string;
  }
) {
  // Emit real-time event
  datasetTaskEventEmitter.emitDatasetTaskEvent({
    taskId,
    type,
    data: data || {},
    timestamp: new Date(),
  });

  // Persist output to database if it's console output
  if (type === 'output' && data?.output) {
    const taskRepository = AppDataSource.getRepository(DatasetTask);
    const task = await taskRepository.findOne({
      where: { id: taskId }
    });
    
    if (task) {
      const currentOutput = task.executionOutput || [];
      currentOutput.push(data.output);
      
      await taskRepository.update(taskId, {
        executionOutput: currentOutput
      });
    }
  }

  // Update status in database for status changes
  if ((type === 'status' || type === 'completed') && data?.status) {
    const taskRepository = AppDataSource.getRepository(DatasetTask);
    const updateData: any = { status: data.status };
    
    // Clear execution output when starting execution
    if (data.status === 'executing') {
      updateData.executionOutput = [];
      updateData.error = null;
    }
    
    await taskRepository.update(taskId, updateData);
  }

  // Update error status
  if (type === 'error' && data?.error) {
    const taskRepository = AppDataSource.getRepository(DatasetTask);
    await taskRepository.update(taskId, {
      status: 'error',
      error: data.error
    });
  }
}

export class DatasetTaskService {
  private get repository() {
    return AppDataSource.getRepository(DatasetTask);
  }
  
  private get rawDatasetRepository() {
    return AppDataSource.getRepository(RawDataset);
  }

  private async loadGeneratedDatasets(task: DatasetTask): Promise<void> {
    try {
      const datasets = await this.rawDatasetRepository.find({
        where: {
          sourceTaskId: task.id,
        },
      });
      task.generatedDatasets = datasets;
    } catch (error) {
      console.error(
        `[DatasetTaskService] Error loading generated datasets for task ${task.id}:`,
        error
      );
      task.generatedDatasets = [];
    }
  }

  async list(): Promise<DatasetTask[]> {
    console.log(`[DatasetTaskService] Finding all dataset tasks`);
    
    const tasks = await this.repository.find({
      order: { createdAt: 'DESC' },
    });

    // Load generated datasets for each task and normalize executionOutput
    for (const task of tasks) {
      await this.loadGeneratedDatasets(task);
      // Ensure executionOutput is always an array
      if (!task.executionOutput) {
        task.executionOutput = [];
      }
    }

    return tasks;
  }

  async findById(id: number): Promise<DatasetTask | null> {
    console.log(`[DatasetTaskService] Finding dataset task by id: ${id}`);
    
    const task = await this.repository.findOne({
      where: { id },
    });

    if (task) {
      await this.loadGeneratedDatasets(task);
      // Ensure executionOutput is always an array
      if (!task.executionOutput) {
        task.executionOutput = [];
      }
    }

    return task;
  }

  async create(data: {
    name: string;
    description: string;
    script: string;
    tags?: string[];
    inputDatasets?: InputDatasetDependency[];
    rerunAutomatically?: boolean;
  }): Promise<DatasetTask> {
    console.log(`[DatasetTaskService] Creating new task: ${data.name}`);

    // Create the task object
    const taskData = {
      name: data.name,
      description: data.description,
      script: data.script,
      tags: data.tags || [],
      status: 'draft' as const,
      version: 1,
      executionOutput: [],
      inputDatasets: data.inputDatasets || null,
      rerunAutomatically: data.rerunAutomatically || false,
    };

    const task = this.repository.create(taskData);

    // Basic validation
    if (!task.name?.trim()) {
      throw new Error('Task name is required');
    }

    // Verify referenced datasets exist if inputDatasets are provided
    if (task.inputDatasets && task.inputDatasets.length > 0) {
      for (const inputDep of task.inputDatasets) {
        const dataset = await this.rawDatasetRepository.findOne({
          where: { id: inputDep.datasetId },
        });
        if (!dataset) {
          throw new Error(`Input dataset with id ${inputDep.datasetId} not found`);
        }
        
        // If a specific version is requested, verify it exists
        if (inputDep.version) {
          const versionedDataset = await this.rawDatasetRepository.findOne({
            where: { id: inputDep.datasetId, version: inputDep.version },
          });
          if (!versionedDataset) {
            throw new Error(`Input dataset with id ${inputDep.datasetId} version ${inputDep.version} not found`);
          }
        }
      }

      // Freeze any tasks whose datasets are now being used as dependencies
      await this.freezeTasksWithDependencies(task.inputDatasets);
    }

    return await this.repository.save(task);
  }

  async update(
    id: number,
    data: Partial<{
      name: string;
      description: string;
      script: string;
      tags: string[];
      inputDatasets: InputDatasetDependency[];
      rerunAutomatically: boolean;
    }>
  ): Promise<DatasetTask> {
    console.log(`[DatasetTaskService] Updating dataset task ${id}`);

    const task = await this.findById(id);
    if (!task) {
      throw new Error('Task not found');
    }

    // If task is frozen, create a new version instead of updating
    if (task.status === 'frozen') {
      console.log(`[DatasetTaskService] Task ${id} is frozen, creating new version`);
      return await this.createNewVersion(task, data);
    }

    // Validate any dataset references if they're being updated
    if (data.inputDatasets && data.inputDatasets.length > 0) {
      for (const inputDep of data.inputDatasets) {
        const dataset = await this.rawDatasetRepository.findOne({
          where: { id: inputDep.datasetId },
        });
        if (!dataset) {
          throw new Error(`Input dataset with id ${inputDep.datasetId} not found`);
        }
        
        // If a specific version is requested, verify it exists
        if (inputDep.version) {
          const versionedDataset = await this.rawDatasetRepository.findOne({
            where: { id: inputDep.datasetId, version: inputDep.version },
          });
          if (!versionedDataset) {
            throw new Error(`Input dataset with id ${inputDep.datasetId} version ${inputDep.version} not found`);
          }
        }
      }

      // Freeze any tasks whose datasets are now being used as dependencies
      await this.freezeTasksWithDependencies(data.inputDatasets);
    }

    await this.repository.update(id, data);
    return await this.findById(id) as DatasetTask;
  }

  async createNewVersion(
    frozenTask: DatasetTask,
    updates: Partial<{
      name: string;
      description: string;
      script: string;
      tags: string[];
      inputDatasets: InputDatasetDependency[];
      rerunAutomatically: boolean;
    }>
  ): Promise<DatasetTask> {
    console.log(`[DatasetTaskService] Creating new version from frozen task ${frozenTask.id}`);

    const newTask = this.repository.create({
      name: updates.name || frozenTask.name,
      description: updates.description || frozenTask.description,
      script: updates.script || frozenTask.script,
      tags: updates.tags || frozenTask.tags,
      status: 'draft',
      version: (frozenTask.version || 1) + 1,
      frozenFromTaskId: frozenTask.id,
      inputDatasets: updates.inputDatasets || frozenTask.inputDatasets,
      rerunAutomatically: updates.rerunAutomatically ?? frozenTask.rerunAutomatically,
    });

    return await this.repository.save(newTask);
  }

  async delete(id: number): Promise<void> {
    console.log(`[DatasetTaskService] Deleting dataset task ${id}`);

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
  }

  /**
   * Freeze tasks that have datasets being used as dependencies by other tasks
   */
  async freezeTasksWithDependencies(inputDatasets: { datasetId: number; version?: number }[]): Promise<void> {
    console.log('[DatasetTaskService] Checking for tasks to freeze based on dataset dependencies');
    
    if (!inputDatasets || inputDatasets.length === 0) {
      return;
    }

    // Get the dataset IDs we're depending on
    const datasetIds = inputDatasets.map(input => input.datasetId).filter(id => id > 0);
    
    if (datasetIds.length === 0) {
      return;
    }

    // Find the source task IDs for these datasets
    const rawDatasetRepository = AppDataSource.getRepository(RawDataset);
    const datasets = await rawDatasetRepository.find({
      where: { id: In(datasetIds) },
      select: ['id', 'sourceTaskId']
    });

    const sourceTaskIds = [...new Set(datasets.map(d => d.sourceTaskId))];
    
    if (sourceTaskIds.length === 0) {
      return;
    }

    // Find tasks that are completed but not yet frozen
    const tasksToFreeze = await this.repository.find({
      where: { 
        id: In(sourceTaskIds),
        status: 'completed'
      }
    });

    // Freeze these tasks since they now have dependencies
    for (const task of tasksToFreeze) {
      await this.repository.update(task.id, { status: 'frozen' });
      console.log(`[DatasetTaskService] Froze task ${task.id} ("${task.name}") - datasets now have dependencies`);
    }

    if (tasksToFreeze.length > 0) {
      console.log(`[DatasetTaskService] Froze ${tasksToFreeze.length} task(s) due to new dependencies`);
    }
  }

  async execute(id: number): Promise<RawDataset[]> {
    console.log(`[DatasetTaskService] Executing dataset task ${id}`);

    const task = await this.findById(id);
    if (!task) {
      throw new Error('Task not found');
    }

    if (task.status === 'executing') {
      throw new Error('Task is already being executed');
    }

    const isReExecution = task.status === 'frozen' || task.status === 'completed';

    // Update status to executing using event system
    await emitAndPersistTaskExecutionEvent(id, 'status', { status: 'executing' });

    try {
      // Execute the script - all tasks are now generic
      const result = await this.executeScript(task);
      console.log(`[DatasetTaskService] Script execution result:`, JSON.stringify(result, null, 2));

      // Handle multiple dataset creation
      const datasets: RawDataset[] = [];
      let datasetVersion = 1;
      let previousDatasetId: number | null = null;

      if (isReExecution) {
        const existingDatasets = await this.rawDatasetRepository.find({
          where: { sourceTaskId: task.id, status: 'completed' },
          order: { version: 'DESC' },
        });

        if (existingDatasets.length > 0) {
          const latestDataset = existingDatasets[0];
          const resultsAreDifferent = await this.compareDatasetResults(latestDataset, result);

          if (resultsAreDifferent) {
            console.log(`[DatasetTaskService] Re-execution produced different results, creating new version`);
            datasetVersion = latestDataset.version + 1;
            previousDatasetId = latestDataset.id;
          } else {
            console.log(`[DatasetTaskService] Re-execution produced identical results, returning existing datasets`);
            await emitAndPersistTaskExecutionEvent(id, 'completed', { status: 'completed' });
            return existingDatasets.filter(d => d.version === latestDataset.version);
          }
        }
      }

      // Check if we have multiple outputs
      if (result.outputCount && result.outputs && result.outputs.length > 0) {
        // Create multiple datasets
        console.log(`[DatasetTaskService] Creating ${result.outputs.length} datasets from task outputs`);
        
        for (let i = 0; i < result.outputs.length; i++) {
          const output = result.outputs[i];
          console.log(`[DatasetTaskService] Creating dataset ${i + 1}/${result.outputs.length}: ${output.name}`);
          console.log(`[DatasetTaskService] Dataset details:`, {
            name: output.name,
            description: output.description,
            format: output.format,
            filePath: output.filePath,
            fileSize: output.fileSize
          });
          
          // Validate required fields
          if (!output.name || output.name.trim() === '') {
            throw new Error(`Dataset ${i + 1} has empty or missing name`);
          }
          if (!output.filePath) {
            throw new Error(`Dataset ${i + 1} (${output.name}) has missing file path`);
          }
          
          try {
            const dataset = await this.rawDatasetRepository.save({
              name: output.name.trim(),
              description: output.description || '',
              tags: output.tags || [],
              status: 'completed',
              metadata: output.metadata || {},
              schema: output.schema || {},
              format: output.format || 'unknown',
              filePath: output.filePath,
              fileSize: output.fileSize || 0,
              executionTime: result.executionTime,
              sourceTaskId: task.id,
              sourceType: 'dataset-task',
              version: datasetVersion,
              previousDatasetId: previousDatasetId,
            });
            
            console.log(`[DatasetTaskService] Successfully created dataset ${dataset.id} (${output.name})`);
            datasets.push(dataset);
          } catch (saveError) {
            console.error(`[DatasetTaskService] Failed to save dataset ${output.name}:`, saveError);
            throw new Error(`Failed to save dataset ${output.name}: ${saveError.message}`);
          }
        }
      } else {
        // Single output (should not happen with new format, but handle gracefully)
        const dataset = await this.rawDatasetRepository.save({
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
          sourceType: 'dataset-task',
          version: datasetVersion,
          previousDatasetId: previousDatasetId,
        });
        datasets.push(dataset);
      }

      // Keep the task in completed status instead of freezing it immediately
      // Tasks will only be frozen when another task creates a dependency on their datasets
      await emitAndPersistTaskExecutionEvent(id, 'completed', { status: 'completed' });

      console.log(`[DatasetTaskService] Task ${id} completed, ${datasets.length} dataset(s) created`);

      // Trigger automatic reruns for dependent tasks for each dataset
      for (const dataset of datasets) {
        await this.triggerAutomaticReruns(dataset);
      }

      return datasets;
    } catch (error) {
      await emitAndPersistTaskExecutionEvent(id, 'error', {
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  private async executeScript(task: DatasetTask): Promise<any> {
    // Generic script execution - all tasks now follow the same pattern
    const workingDirectory = configService.getWorkingDirectory();

    // Prepare script execution environment
    const scriptsDir = configService.getScriptsDirectory();
    await fs.mkdir(scriptsDir, { recursive: true });

    // Load input datasets first
    const inputDatasets: any[] = [];
    if (task.inputDatasets && task.inputDatasets.length > 0) {
      for (const inputDep of task.inputDatasets) {
        // Find the dataset (use specific version if requested, otherwise latest)
        const whereCondition: any = { id: inputDep.datasetId };
        if (inputDep.version) {
          whereCondition.version = inputDep.version;
        }
        
        const dataset = await this.rawDatasetRepository.findOne({
          where: whereCondition,
          order: inputDep.version ? {} : { version: 'DESC' }, // Get latest if no version specified
        });
        
        if (dataset) {
          inputDatasets.push({
            id: dataset.id,
            name: dataset.name,
            description: dataset.description,
            filePath: dataset.filePath,
            format: dataset.format,
            version: dataset.version,
            alias: inputDep.datasetName || dataset.name,
            schema: dataset.schema,
            metadata: dataset.metadata,
          });
        }
      }
    }

    // Create the complete script with header, user code, and footer
    const completeScript = this.buildCompleteScript(task, inputDatasets, workingDirectory);
    
    const scriptPath = path.join(scriptsDir, `task-${task.id}-${Date.now()}.py`);

    console.log("[DatasetTaskService] Writing script to:", scriptPath);

    await fs.writeFile(scriptPath, completeScript);

    // Prepare environment variables
    const envVars: Record<string, string> = {
      ...process.env,
      PYTHONPATH: scriptsDir,
      TASK_ID: task.id.toString(),
      TASK_NAME: task.name,
      DATA_DIR: workingDirectory,
    };

    // Get the configured Python executable
    const pythonExecutable = configService.getPythonExecutable();
    const executionTimeout = configService.getExecutionTimeout();

    return new Promise((resolve, reject) => {
      const pythonProcess = spawn(pythonExecutable, [scriptPath], {
        stdio: ['pipe', 'pipe', 'pipe'],
        env: envVars,
        cwd: workingDirectory,
        timeout: executionTimeout,
      });

      let stdout = '';
      let stderr = '';

      pythonProcess.stdout.on('data', async (data) => {
        const output = data.toString();
        stdout += output;
        
        // Extract real-time output and status messages
        const lines = output.split('\n');
        for (const line of lines) {
          if (line.startsWith('VORTEX_OUTPUT:')) {
            const userOutput = line.replace('VORTEX_OUTPUT:', '');
            
            // Emit real-time output event
            try {
              await emitAndPersistTaskExecutionEvent(task.id, 'output', {
                output: userOutput
              });
            } catch (updateError) {
              console.warn('Failed to emit execution output:', updateError);
            }
          } else if (line.startsWith('VORTEX_STATUS:')) {
            const statusMessage = line.replace('VORTEX_STATUS:', '');
            
            // Emit status message as output
            try {
              await emitAndPersistTaskExecutionEvent(task.id, 'output', {
                output: `[STATUS] ${statusMessage}`
              });
            } catch (updateError) {
              console.warn('Failed to emit status message:', updateError);
            }
          }
        }
      });

      pythonProcess.stderr.on('data', async (data) => {
        const errorOutput = data.toString();
        stderr += errorOutput;
        
        // Emit error output event
        try {
          await emitAndPersistTaskExecutionEvent(task.id, 'output', {
            output: `[ERROR] ${errorOutput}`
          });
        } catch (updateError) {
          console.warn('Failed to emit error output:', updateError);
        }
      });

      pythonProcess.on('close', async (code) => {
        /*
        try {
          await fs.unlink(scriptPath);
        } catch (cleanupError) {
          console.warn(`Failed to cleanup script file: ${cleanupError}`);
        }
        */

        if (code !== 0) {
          // Emit final error status
          try {
            await emitAndPersistTaskExecutionEvent(task.id, 'error', {
              error: `Script execution failed: ${stdout}, ${stderr}`
            });
          } catch (updateError) {
            console.warn('Failed to emit final error:', updateError);
          }
          reject(new Error(`Script execution failed: ${stdout}, ${stderr}`));
          return;
        }

        try {
          // Look for VORTEX_RESULT in stdout
          const resultMatch = stdout.match(/VORTEX_RESULT_START\n([\s\S]*?)\nVORTEX_RESULT_END/);

          if (resultMatch && resultMatch[1]) {
            const result = JSON.parse(resultMatch[1]);
            console.log('Script execution result:', result);
            if (result.success) {
              resolve(result);
            } else {
              reject(new Error(result.error || 'Script execution failed'));
            }
          } else {
            // Fallback to old method for backwards compatibility
            const lines = stdout.trim().split('\n');
            const lastLine = lines[lines.length - 1];
            const result = JSON.parse(lastLine);
            resolve(result);
          }
        } catch (parseError) {
          reject(new Error(`Failed to parse script output: ${parseError.message}\nOutput: ${stdout}`));
        }
      });

      pythonProcess.on('error', async (error) => {
        // Emit process error
        try {
          await emitAndPersistTaskExecutionEvent(task.id, 'error', {
            error: `Failed to start Python process: ${error.message}`
          });
        } catch (updateError) {
          console.warn('Failed to emit process error:', updateError);
        }
        
        reject(new Error(`Failed to start Python process: ${error.message}`));
      });
    });
  }

  private buildCompleteScript(task: DatasetTask, inputDatasets: any[], workingDirectory: string): string {
    const header = this.buildScriptHeader(task, inputDatasets, workingDirectory);
    const footer = this.buildScriptFooter(task, workingDirectory);
    
    // Indent the user script to be inside the try block (4 spaces)
    const indentedScript = task.script
      .split('\n')
      .map(line => line.trim() ? `    ${line}` : line)
      .join('\n');
    
    return `${header}

    # USER SCRIPT BEGINS HERE
${indentedScript}
    # USER SCRIPT ENDS HERE

${footer}`;
  }

  private buildScriptHeader(task: DatasetTask, inputDatasets: any[], workingDirectory: string): string {
    return `#!/usr/bin/env python3
import sys
import os
from pathlib import Path

# Add the local vortex utilities to the path (symlinked in vortex directory)
script_dir = Path(__file__).parent
vortex_dir = script_dir.parent  # Go up from scripts/ to vortex/
vortex_utils_path = str(vortex_dir)
if vortex_utils_path not in sys.path:
    sys.path.insert(0, vortex_utils_path)

# Import Vortex utilities
from vortex_utils import (
    DataframeDataset, JSONDataset, InputDataset, Task, initialize_task_environment,
    output_task_result, handle_script_error, original_print, print
)

# Initialize task environment
task_data = ${JSON.stringify({ id: task.id, name: task.name })}
input_datasets_data = ${JSON.stringify(inputDatasets)}

task = initialize_task_environment(task_data, input_datasets_data)
original_print("VORTEX_STATUS:Starting user script execution...", flush=True)

try:`;
  }

  private buildScriptFooter(task: DatasetTask, workingDirectory: string): string {
    const datasetsDirectory = configService.getDatasetsDirectory();
    return `
    # Process outputs using utility function
    output_task_result(task, r"${datasetsDirectory}")

except Exception as e:
    handle_script_error(e)`;
  }

  private async compareDatasetResults(existingDataset: RawDataset, newResult: any): Promise<boolean> {
    try {
      // For multiple outputs, we need to compare the entire result set, not just the first output
      if (newResult.outputCount && newResult.outputs && newResult.outputs.length > 0) {
        // Get all existing datasets for this task with the same version
        const allExistingDatasets = await this.rawDatasetRepository.find({
          where: { sourceTaskId: existingDataset.sourceTaskId, version: existingDataset.version },
          order: { id: 'ASC' }
        });

        // If the number of outputs changed, definitely different
        if (allExistingDatasets.length !== newResult.outputs.length) {
          console.log(`[DatasetTaskService] Output count changed: ${allExistingDatasets.length} -> ${newResult.outputs.length}`);
          return true;
        }

        // Compare each output with corresponding existing dataset
        for (let i = 0; i < newResult.outputs.length; i++) {
          const newOutput = newResult.outputs[i];
          const existingDataset = allExistingDatasets[i];

          if (!existingDataset) {
            console.log(`[DatasetTaskService] Missing existing dataset for output ${i + 1}`);
            return true;
          }

          if (
            existingDataset.name !== newOutput.name ||
            existingDataset.description !== newOutput.description ||
            existingDataset.format !== newOutput.format ||
            existingDataset.fileSize !== newOutput.fileSize
          ) {
            console.log(`[DatasetTaskService] Dataset ${i + 1} (${newOutput.name}) has changed`);
            return true;
          }

          const existingTags = [...(existingDataset.tags || [])].sort();
          const newTags = [...(newOutput.tags || [])].sort();
          if (JSON.stringify(existingTags) !== JSON.stringify(newTags)) {
            console.log(`[DatasetTaskService] Dataset ${i + 1} (${newOutput.name}) tags changed`);
            return true;
          }

          if (JSON.stringify(existingDataset.schema) !== JSON.stringify(newOutput.schema)) {
            console.log(`[DatasetTaskService] Dataset ${i + 1} (${newOutput.name}) schema changed`);
            return true;
          }
        }

        console.log(`[DatasetTaskService] All ${newResult.outputs.length} outputs are identical to existing datasets`);
        return false;
      } else {
        // Single output comparison (fallback for backward compatibility)
        const resultToCompare = newResult;

        if (
          existingDataset.name !== resultToCompare.name ||
          existingDataset.description !== resultToCompare.description ||
          existingDataset.format !== resultToCompare.format ||
          existingDataset.fileSize !== resultToCompare.fileSize
        ) {
          return true;
        }

        const existingTags = [...(existingDataset.tags || [])].sort();
        const newTags = [...(resultToCompare.tags || [])].sort();
        if (JSON.stringify(existingTags) !== JSON.stringify(newTags)) {
          return true;
        }

        if (JSON.stringify(existingDataset.schema) !== JSON.stringify(resultToCompare.schema)) {
          return true;
        }

        return false;
      }
    } catch (error) {
      console.warn('[DatasetTaskService] Error comparing datasets, assuming different:', error);
      return true;
    }
  }

  private async triggerAutomaticReruns(dataset: RawDataset): Promise<void> {
    // Find tasks that depend on this dataset and should rerun automatically
    const allTasks = await this.repository.find({
      where: { rerunAutomatically: true },
    });

    // Filter tasks that have this dataset as an input dependency
    const dependentTasks = allTasks.filter(task => {
      if (!task.inputDatasets || task.inputDatasets.length === 0) {
        return false;
      }
      
      return task.inputDatasets.some(inputDep => inputDep.datasetId === dataset.id);
    });

    for (const dependentTask of dependentTasks) {
      if (dependentTask.status === 'frozen') {
        try {
          console.log(`[DatasetTaskService] Triggering automatic rerun for task ${dependentTask.id}`);
          await this.execute(dependentTask.id);
        } catch (error) {
          console.warn(`[DatasetTaskService] Failed to rerun task ${dependentTask.id}:`, error);
        }
      }
    }
  }

  async triggerAutomaticRerun(datasetId: number): Promise<void> {
    // External method for triggering reruns when datasets are updated
    const dataset = await this.rawDatasetRepository.findOne({
      where: { id: datasetId },
    });

    if (dataset) {
      await this.triggerAutomaticReruns(dataset);
    }
  }
}

export const datasetTaskService = new DatasetTaskService();

// tRPC procedures
export const datasetTaskServiceTrpc = {
  list: publicProcedure
    .input(z.object({}).optional())
    .output(
      z.array(
        z.object({
          id: z.number(),
          name: z.string(),
          description: z.string(),
          script: z.string(),
          tags: z.array(z.string()),
          status: z.enum(['draft', 'executing', 'completed', 'error', 'frozen']),
          error: z.string().nullable(),
          executionOutput: z.array(z.string()).nullable().transform(val => val || []),
          version: z.number(),
          frozenFromTaskId: z.number().nullable(),
          inputDatasets: z.array(z.object({
            datasetId: z.number(),
            datasetName: z.string().optional(),
            version: z.number().optional(),
            requiredColumns: z.array(z.object({
              name: z.string(),
              type: z.enum(['string', 'number', 'boolean', 'date']),
              required: z.boolean(),
              description: z.string().optional(),
            })).optional(),
          })).nullable(),
          rerunAutomatically: z.boolean(),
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
    .query(async () => 
      datasetTaskService.list()
    ),

  getById: publicProcedure
    .input(z.object({ id: z.number() }))
    .output(
      z.object({
        id: z.number(),
        name: z.string(),
        description: z.string(),
        script: z.string(),
        tags: z.array(z.string()),
        status: z.enum(['draft', 'executing', 'completed', 'error', 'frozen']),
        error: z.string().nullable(),
        executionOutput: z.array(z.string()).nullable().transform(val => val || []),
        version: z.number(),
        frozenFromTaskId: z.number().nullable(),
        inputDatasets: z.array(z.object({
          datasetId: z.number(),
          datasetName: z.string().optional(),
          version: z.number().optional(),
          requiredColumns: z.array(z.object({
            name: z.string(),
            type: z.enum(['string', 'number', 'boolean', 'date']),
            required: z.boolean(),
            description: z.string().optional(),
          })).optional(),
        })).nullable(),
        rerunAutomatically: z.boolean(),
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
      }).nullable()
    )
    .query(async ({ input }) =>
      datasetTaskService.findById(input.id)
    ),

  create: publicProcedure
    .input(
      z.object({
        name: z.string().min(1),
        description: z.string(),
        script: z.string().min(1),
        tags: z.array(z.string()).optional(),
        inputDatasets: z.array(z.object({
          datasetId: z.number(),
          datasetName: z.string().optional(),
          version: z.number().optional(),
          requiredColumns: z.array(z.object({
            name: z.string(),
            type: z.enum(['string', 'number', 'boolean', 'date']),
            required: z.boolean(),
            description: z.string().optional(),
          })).optional(),
        })).optional(),
        rerunAutomatically: z.boolean().optional(),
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
        executionOutput: z.array(z.string()),
        version: z.number(),
        frozenFromTaskId: z.number().nullable(),
        inputDatasets: z.array(z.object({
          datasetId: z.number(),
          datasetName: z.string().optional(),
          version: z.number().optional(),
          requiredColumns: z.array(z.object({
            name: z.string(),
            type: z.enum(['string', 'number', 'boolean', 'date']),
            required: z.boolean(),
            description: z.string().optional(),
          })).optional(),
        })).nullable(),
        rerunAutomatically: z.boolean(),
        createdAt: z.date(),
        updatedAt: z.date(),
      })
    )
    .mutation(async ({ input }) => datasetTaskService.create(input)),

  update: publicProcedure
    .input(
      z.object({
        id: z.number(),
        name: z.string().optional(),
        description: z.string().optional(),
        script: z.string().optional(),
        tags: z.array(z.string()).optional(),
        inputDatasets: z.array(z.object({
          datasetId: z.number(),
          datasetName: z.string().optional(),
          version: z.number().optional(),
          requiredColumns: z.array(z.object({
            name: z.string(),
            type: z.enum(['string', 'number', 'boolean', 'date']),
            required: z.boolean(),
            description: z.string().optional(),
          })).optional(),
        })).optional(),
        rerunAutomatically: z.boolean().optional(),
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
        executionOutput: z.array(z.string()),
        version: z.number(),
        frozenFromTaskId: z.number().nullable(),
        inputDatasets: z.array(z.object({
          datasetId: z.number(),
          datasetName: z.string().optional(),
          version: z.number().optional(),
          requiredColumns: z.array(z.object({
            name: z.string(),
            type: z.enum(['string', 'number', 'boolean', 'date']),
            required: z.boolean(),
            description: z.string().optional(),
          })).optional(),
        })).nullable(),
        rerunAutomatically: z.boolean(),
        createdAt: z.date(),
        updatedAt: z.date(),
      })
    )
    .mutation(async ({ input }) => {
      const { id, ...data } = input;
      return datasetTaskService.update(id, data);
    }),

  execute: publicProcedure
    .input(z.object({ id: z.number() }))
    .output(
      z.object({
        success: z.boolean(),
        datasetIds: z.array(z.number()),
        message: z.string(),
      })
    )
    .mutation(async ({ input }) => {
      const datasets = await datasetTaskService.execute(input.id);
      return {
        success: true,
        datasetIds: datasets.map(d => d.id),
        message: `${datasets.length} dataset(s) created successfully`,
      };
    }),

  delete: publicProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      await datasetTaskService.delete(input.id);
      return { success: true };
    }),

  createNewVersion: publicProcedure
    .input(
      z.object({
        frozenTaskId: z.number(),
        updates: z.object({
          name: z.string().optional(),
          description: z.string().optional(),
          script: z.string().optional(),
          tags: z.array(z.string()).optional(),
          inputDatasets: z.array(z.object({
            datasetId: z.number(),
            datasetName: z.string().optional(),
            version: z.number().optional(),
            requiredColumns: z.array(z.object({
              name: z.string(),
              type: z.enum(['string', 'number', 'boolean', 'date']),
              required: z.boolean(),
              description: z.string().optional(),
            })).optional(),
          })).optional(),
          rerunAutomatically: z.boolean().optional(),
        }).optional(),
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
        executionOutput: z.array(z.string()),
        version: z.number(),
        frozenFromTaskId: z.number().nullable(),
        createdAt: z.date(),
        updatedAt: z.date(),
      })
    )
    .mutation(async ({ input }) => {
      const frozenTask = await datasetTaskService.findById(input.frozenTaskId);
      if (!frozenTask) {
        throw new Error('Frozen task not found');
      }
      if (frozenTask.status !== 'frozen') {
        throw new Error('Can only create new version from frozen tasks');
      }
      return datasetTaskService.createNewVersion(frozenTask, input.updates || {});
    }),

  // Subscription for real-time execution updates
  onExecutionUpdate: publicProcedure
    .input(z.object({ taskId: z.number() }))
    .subscription(({ input }) => {
      console.log(`🔔 New subscription for dataset task ${input.taskId}`);
      
      return observable<{
        type: 'status' | 'output' | 'error' | 'completed';
        data: {
          status?: 'executing' | 'completed' | 'error';
          output?: string;
          error?: string;
        };
        timestamp: Date;
      }>((emit) => {
        console.log(`📡 Setting up observer for dataset task ${input.taskId}`);
        
        const unsubscribe = datasetTaskEventEmitter.subscribeToDatasetTask(
          input.taskId,
          (event) => {
            console.log(`📨 Emitting event for dataset task ${input.taskId}:`, event.type);
            emit.next({
              type: event.type,
              data: event.data,
              timestamp: event.timestamp,
            });
          }
        );

        return () => {
          console.log(`🔕 Unsubscribing from dataset task ${input.taskId}`);
          unsubscribe();
        };
      });
    }),
};
