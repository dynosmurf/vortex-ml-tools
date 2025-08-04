import { Repository, In } from 'typeorm';
import { AppDataSource } from '../data-source';
import { DatasetTask, InputDatasetDependency } from '../entities/dataset-task.entity';
import { RawDataset } from '../entities/raw-dataset.entity';
import { spawn } from 'child_process';
import { promises as fs } from 'fs';
import path from 'path';
import { z } from 'zod';
import { publicProcedure } from '../utils/trpc';
import { configService } from './config.service';

export class DatasetTaskService {
  private repository: Repository<DatasetTask>;
  private rawDatasetRepository: Repository<RawDataset>;

  constructor() {
    this.repository = AppDataSource.getRepository(DatasetTask);
    this.rawDatasetRepository = AppDataSource.getRepository(RawDataset);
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

    // Load generated datasets for each task
    for (const task of tasks) {
      await this.loadGeneratedDatasets(task);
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

  async execute(id: number): Promise<RawDataset> {
    console.log(`[DatasetTaskService] Executing dataset task ${id}`);

    const task = await this.findById(id);
    if (!task) {
      throw new Error('Task not found');
    }

    if (task.status === 'executing') {
      throw new Error('Task is already being executed');
    }

    const isReExecution = task.status === 'frozen' || task.status === 'completed';

    // Update status to executing
    await this.repository.update(id, {
      status: 'executing',
      error: null,
      executionOutput: null,
    });

    try {
      // Execute the script - all tasks are now generic
      const result = await this.executeScript(task);

      // Handle dataset creation and versioning logic (same for all task types)
      let dataset: RawDataset;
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
            console.log(`[DatasetTaskService] Re-execution produced identical results, returning existing dataset`);
            await this.repository.update(id, { status: 'completed', error: null });
            return latestDataset;
          }
        }
      }

      // Create the raw dataset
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
        sourceType: 'dataset-task',
        version: datasetVersion,
        previousDatasetId: previousDatasetId,
      });

      // Keep the task in completed status instead of freezing it immediately
      // Tasks will only be frozen when another task creates a dependency on their datasets
      await this.repository.update(id, {
        status: 'completed',
        error: null,
      });

      console.log(`[DatasetTaskService] Task ${id} completed, dataset ${dataset.id} created`);

      // Trigger automatic reruns for dependent tasks
      await this.triggerAutomaticReruns(dataset);

      return dataset;
    } catch (error) {
      await this.repository.update(id, {
        status: 'error',
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  private async executeScript(task: DatasetTask): Promise<any> {
    // Generic script execution - all tasks now follow the same pattern
    const workingDirectory = configService.getWorkingDirectory();

    // Prepare script execution environment
    const scriptsDir = path.join(workingDirectory, 'scripts');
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
      let executionOutput = '';

      pythonProcess.stdout.on('data', async (data) => {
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

      pythonProcess.stderr.on('data', async (data) => {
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

      pythonProcess.on('close', async (code) => {
        /*
        try {
          await fs.unlink(scriptPath);
        } catch (cleanupError) {
          console.warn(`Failed to cleanup script file: ${cleanupError}`);
        }
        */

        if (code !== 0) {
          // Update final execution output with error
          try {
            await this.repository.update(task.id, {
              executionOutput: executionOutput.trim(),
            });
          } catch (updateError) {
            console.warn('Failed to update final execution output:', updateError);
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
        // Update final execution output with error
        try {
          await this.repository.update(task.id, {
            executionOutput: executionOutput.trim(),
          });
        } catch (updateError) {
          console.warn('Failed to update execution output on process error:', updateError);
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
import json
import os
import pandas as pd
from pathlib import Path
from typing import List, Union, Optional, Dict, Any

# Store original print for system messages
original_print = print

# Enhanced print function for real-time output tracking
def vortex_print(*args, **kwargs):
    output = ' '.join(str(arg) for arg in args)
    original_print(f"VORTEX_OUTPUT:{output}", flush=True)

# Replace built-in print with our enhanced version in user code
print = vortex_print

class RawDataset:
    """Class representing a raw dataset that can be created and returned by task scripts."""
    
    def __init__(self, name: str, description: str, data: pd.DataFrame, 
                 format: str = "csv", tags: Optional[List[str]] = None, 
                 metadata: Optional[Dict[str, Any]] = None):
        self.name = name
        self.description = description
        self.data = data
        self.format = format.lower()
        self.tags = tags or []
        self.metadata = metadata or {}
        
        # Validate format
        if self.format not in ['csv', 'parquet', 'json']:
            raise ValueError(f"Unsupported format: {format}. Supported formats: csv, parquet, json")
    
    def save_data(self, base_path: str) -> str:
        """Save the dataset to disk and return the actual file path."""
        if self.format == 'csv':
            file_path = f"{base_path}.csv"
            self.data.to_csv(file_path, index=False)
        elif self.format == 'parquet':
            file_path = f"{base_path}.parquet"
            self.data.to_parquet(file_path, index=False)
        elif self.format == 'json':
            file_path = f"{base_path}.json"
            self.data.to_json(file_path, orient='records', indent=2)
        else:
            raise ValueError(f"Unsupported format: {self.format}")
        
        return file_path
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert dataset metadata to dictionary."""
        return {
            "name": self.name,
            "description": self.description,
            "format": self.format,
            "tags": self.tags,
            "metadata": self.metadata,
            "shape": list(self.data.shape),
            "columns": list(self.data.columns),
            "dtypes": {col: str(dtype) for col, dtype in self.data.dtypes.items()}
        }

class InputDataset:
    """Class representing an input dataset available to the task."""
    
    def __init__(self, id: int, name: str, description: str, file_path: str, 
                 format: str, version: int, alias: str, schema: Optional[Dict] = None,
                 metadata: Optional[Dict] = None):
        self.id = id
        self.name = name
        self.description = description
        self.file_path = file_path
        self.format = format
        self.version = version
        self.alias = alias
        self.schema = schema
        self.metadata = metadata
        self._data = None
    
    @property
    def data(self) -> pd.DataFrame:
        """Lazily load and return the dataset."""
        if self._data is None:
            if self.format.lower() == 'csv':
                self._data = pd.read_csv(self.file_path, low_memory=False)
            elif self.format.lower() == 'parquet':
                self._data = pd.read_parquet(self.file_path)
            elif self.format.lower() == 'json':
                self._data = pd.read_json(self.file_path)
            else:
                raise ValueError(f"Unsupported format: {self.format}")
        return self._data
    
    def __repr__(self):
        return f"InputDataset(name='{self.name}', version={self.version}, shape={self.data.shape})"

class Task:
    """Main task class that provides access to inputs and output handling."""
    
    def __init__(self, task_id: int, task_name: str, input_datasets: List[InputDataset]):
        self.id = task_id
        self.name = task_name
        self.inputs = input_datasets
        self._outputs = []
    
    def output(self, dataset: Union[RawDataset, List[RawDataset]]) -> None:
        """Set the output dataset(s) for this task."""
        if isinstance(dataset, list):
            self._outputs.extend(dataset)
        else:
            self._outputs.append(dataset)
    
    def get_outputs(self) -> List[RawDataset]:
        """Get all output datasets."""
        return self._outputs

# Initialize input datasets
input_datasets = []
${inputDatasets.map((dataset, index) => `
input_datasets.append(InputDataset(
    id=${dataset.id},
    name="${dataset.name}",
    description="${dataset.description}",
    file_path="${dataset.filePath}",
    format="${dataset.format}",
    version=${dataset.version},
    alias="${dataset.alias}",
    schema=${JSON.stringify(dataset.schema)},
    metadata=${JSON.stringify(dataset.metadata)}
))`).join('')}

# Create the task instance
task = Task(
    task_id=${task.id},
    task_name="${task.name}",
    input_datasets=input_datasets
)

original_print("VORTEX_STATUS:Task initialized with {} input datasets".format(len(input_datasets)), flush=True)
original_print("VORTEX_STATUS:Starting user script execution...", flush=True)

try:`;
  }

  private buildScriptFooter(task: DatasetTask, workingDirectory: string): string {
    return `
    original_print("VORTEX_STATUS:User script completed, processing outputs...", flush=True)
    
    # Process outputs
    outputs = task.get_outputs()
    if not outputs:
        raise ValueError("Task must call task.output() with at least one RawDataset")
    
    if len(outputs) > 1:
        raise ValueError("Multiple outputs not yet supported, please provide a single RawDataset")
    
    result_dataset = outputs[0]
    
    # Validate that result is a RawDataset instance
    if not isinstance(result_dataset, RawDataset):
        raise ValueError(f"Task output must be a RawDataset instance, got {type(result_dataset)}")
    
    original_print("VORTEX_STATUS:Saving dataset...", flush=True)
    
    # Generate filename based on dataset name and timestamp
    import time
    timestamp = int(time.time() * 1000)
    filename = f"{result_dataset.name}_task_${task.id}_{timestamp}"
    output_dir = Path("${workingDirectory}") / "datasets" / f"task_${task.id}_{timestamp}"
    output_dir.mkdir(parents=True, exist_ok=True)
    output_path = output_dir / filename
    
    # Save the data
    actual_file_path = result_dataset.save_data(str(output_path))
    
    original_print("VORTEX_STATUS:Getting file information...", flush=True)
    # Get file size
    file_size = os.path.getsize(actual_file_path)
    
    # Prepare result metadata
    execution_result = {
        "name": result_dataset.name,
        "description": result_dataset.description,
        "tags": result_dataset.tags,
        "metadata": result_dataset.metadata,
        "schema": result_dataset.to_dict(),
        "format": result_dataset.format,
        "success": True,
        "filePath": actual_file_path,
        "fileSize": file_size,
        "executionTime": None  # Will be calculated by the service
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
    sys.exit(1)`;
  }

  private async compareDatasetResults(existingDataset: RawDataset, newResult: any): Promise<boolean> {
    try {
      if (
        existingDataset.name !== newResult.name ||
        existingDataset.description !== newResult.description ||
        existingDataset.format !== newResult.format ||
        existingDataset.fileSize !== newResult.fileSize
      ) {
        return true;
      }

      const existingTags = [...(existingDataset.tags || [])].sort();
      const newTags = [...(newResult.tags || [])].sort();
      if (JSON.stringify(existingTags) !== JSON.stringify(newTags)) {
        return true;
      }

      if (JSON.stringify(existingDataset.schema) !== JSON.stringify(newResult.schema)) {
        return true;
      }

      return false;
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
          executionOutput: z.string().nullable(),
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
        executionOutput: z.string().nullable(),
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
        executionOutput: z.string().nullable(),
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
        executionOutput: z.string().nullable(),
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
        datasetId: z.number(),
        message: z.string(),
      })
    )
    .mutation(async ({ input }) => {
      const dataset = await datasetTaskService.execute(input.id);
      return {
        success: true,
        datasetId: dataset.id,
        message: `Dataset ${dataset.name} created successfully`,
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
        executionOutput: z.string().nullable(),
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
};
