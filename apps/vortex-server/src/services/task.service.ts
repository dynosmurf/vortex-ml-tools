import { In, Not, DataSource } from 'typeorm';
import { AppDataSource } from '../data-source';
import { Task, InputDatasetDependency } from '../entities/task.entity';
import { Dataset } from '../entities/dataset.entity';
import { Run } from '../entities/run.entity';

import { configService } from './config.service';
import { taskEventEmitter } from '../utils/event-emitter';
import { getRunService } from './run.service';

export class TaskService {
  private dataSource: DataSource;

  constructor(dataSource?: DataSource) {
    console.log("[TaskService] Initializing TaskService", dataSource);
    this.dataSource = dataSource || AppDataSource;
  }

  private get taskRepository() {
    return this.dataSource.getRepository(Task);
  }

  private get datasetRepository() {
    return this.dataSource.getRepository(Dataset);
  }

  // Helper method to emit real-time events and persist execution output
  private async emitAndPersistTaskExecutionEvent(
    taskId: number,
    type: 'status' | 'output' | 'error' | 'completed',
    data?: {
      status?: 'executing' | 'completed' | 'error';
      output?: string;
      error?: string;
    }
  ) {
    // Emit real-time event
    taskEventEmitter.emitTaskEvent({
      taskId,
      type,
      data: data || {},
      timestamp: new Date(),
    });

    // Persist output to database if it's console output
    if (type === 'output' && data?.output) {
      const taskRepository = this.taskRepository;
      const task = await taskRepository.findOne({
        where: { id: taskId },
      });

      if (task) {
        const currentOutput = task.executionOutput || [];
        currentOutput.push(data.output);

        await taskRepository.update(taskId, {
          executionOutput: currentOutput,
          updatedAt: new Date(),
        });
      }
    }

    // Update status in database for status changes
    if ((type === 'status' || type === 'completed') && data?.status) {
      const taskRepository = this.taskRepository;
      const updateData: any = {
        status: data.status,
        updatedAt: new Date(),
      };

      // Clear execution output when starting execution
      if (data.status === 'executing') {
        updateData.executionOutput = [];
        updateData.error = null;
      }

      await taskRepository.update(taskId, updateData);
    }

    // Update error status
    if (type === 'error' && data?.error) {
      const taskRepository = this.taskRepository;
      await taskRepository.update(taskId, {
        status: 'error',
        error: data.error,
        updatedAt: new Date(),
      });
    }
  }

  private async loadGeneratedDatasets(task: Task): Promise<void> {
    try {
      const datasets = await this.datasetRepository.find({
        where: {
          sourceTaskId: task.id,
        },
      });
      task.generatedDatasets = datasets;
    } catch (error) {
      console.error(
        `[TaskService] Error loading generated datasets for task ${task.id}:`,
        error
      );
      task.generatedDatasets = [];
    }
  }

  async listAll(): Promise<Task[]> {
    console.log(`[TaskService] Finding all dataset tasks`);

    const tasks = await this.taskRepository.find({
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

  /**
   * Returns latest version of all tasks by name
   * This uses a subquery to select only the latest version for each name.
   */
  async listLatest(): Promise<Task[]> {
    // Use a subquery to get the latest version for each task name
    const qb = this.taskRepository
      .createQueryBuilder('task')
      .where(qb => {
        const subQuery = qb
          .subQuery()
          .select('MAX(t2.version)')
          .from(Task, 't2')
          .where('t2.name = task.name')
          .getQuery();
        return 'task.version = ' + subQuery;
      })
      .orderBy('task.name', 'ASC');

    const tasks = await qb.getMany();

    // Load generated datasets and normalize executionOutput
    // TODO can this be handled with a relation in TypeORM?
    for (const task of tasks) {
      await this.loadGeneratedDatasets(task);
    }

    return tasks;
  }

  async findById(id: number): Promise<Task | null> {
    console.log(`[TaskService] Finding dataset task by id: ${id}`);

    const task = await this.taskRepository.findOne({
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
  }): Promise<Task> {
    console.log(`[TaskService] Creating new task: ${data.name}`);

    // Create timestamp for creation
    const now = new Date();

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
      createdAt: now,
      updatedAt: now,
    };

    const task = this.taskRepository.create(taskData);

    // Basic validation
    if (!task.name?.trim()) {
      throw new Error('Task name is required');
    }

    // Make sure we cannot create a task with the same name as an existing one
    const existingTask = await this.taskRepository.findOne({
      where: { name: task.name },
    });
    if (existingTask) {
      throw new Error(`Task with name ${task.name} already exists`);
    }

    // Verify referenced datasets exist if inputDatasets are provided
    if (task.inputDatasets && task.inputDatasets.length > 0) {
      for (const inputDep of task.inputDatasets) {
        const dataset = await this.datasetRepository.findOne({
          where: { id: inputDep.datasetId },
        });
        if (!dataset) {
          throw new Error(
            `Input dataset with id ${inputDep.datasetId} not found`
          );
        }

        // If a specific version is requested, verify it exists
        if (inputDep.version) {
          const versionedDataset = await this.datasetRepository.findOne({
            where: { id: inputDep.datasetId, version: inputDep.version },
          });
          if (!versionedDataset) {
            throw new Error(
              `Input dataset with id ${inputDep.datasetId} version ${inputDep.version} not found`
            );
          }
        }
      }

      // Freeze any tasks whose datasets are now being used as dependencies
      await this.freezeTasksWithDependencies(task.inputDatasets);
    }



    let result = await this.taskRepository.save(task);
    result.generatedDatasets = []; // Initialize generated datasets
    console.log("???", result)
    return result;
  }

  /**
   *
   * When we modify a task and change the inputs, or script
   * if the task has ever successfully generated output we should
   * create a new version of the task.
   *
   * changing name should not cause a version bump (but should update name of all previous versions)
   * [v:1, name:X, output:true, inputs:a]  ---> change name:Y ---> [v:1, name:Y, output:true, inputs:a]
   *
   * Changing inputs of task with no output should not cause version bump
   * [v:1, name:X, output:false, inputs:a]  ---> change inputs:b ---> [v:1, name:Y, output:false, inputs:b]
   *
   * Changing inputs of task with outputs should cause a version bump, and reset outputs = false
   * [v:1, name:X, output:true, inputs:a]  ---> change inputs:b ---> [v:1, name:X, output:true, inputs:a] ... [v:2, name:X, output:false, inputs:b]
   *        |                                                                 |
   *        v                                                                 v
   *      {v:1}                                                             {v:1}
   *
   * First execution should set output to true
   * [v:1, name:X, output:false, inputs:a]  ---> execute ---> [v:1, name:X, output:true, inputs:a]
   *                                                                                 |
   *                                                                                 v
   *                                                                               {v:1}
   *
   * Re-running with no task change should create an additional dataset relation (only if datasets differ)
   * [v:1, name:X, output:true, inputs:a]  ---> change inputs:b ---> [v:1, name:X, output:true, inputs:a]
   *        |                                                                 |
   *        v                                                                 v
   *      {v:1, hash:453}                                              {v:1, hash:453}, {v:2, hash:123}
   *
   *
   */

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
  ): Promise<Task> {
    console.log(`[TaskService] Updating dataset task ${id}`);

    let task = await this.findById(id);
    if (!task) {
      throw new Error('Task not found');
    }


    // If task is frozen, update is not allowed, increment the version and perform updates
    // on new version
    if (task.status === 'frozen') {
      console.warn(`[TaskService] Attempted to update frozen task ${id}`);
      task = await this.createNewVersion(task);
    }

    // Check that name exists
    if (!data.name) {
      throw new Error('Task name is required');
    }

    // Check that name is not a duplicate
    const existingTaskWithName = await this.taskRepository.findOne({ where: { name: data.name, id: Not(id) } });

    if (existingTaskWithName) {
      throw new Error(`Task with name ${data.name} already exists (id: ${existingTaskWithName.id})`);
    }

    // TODO: Not sure if this is the correct behavior
    // Updating name should update name of all previous versions of this task.
    if (data.name && task.name != data.name) {
      const prev_versions = await this.taskRepository.find({
        where: { name: task.name, id: Not(id) },
      });
      console.log(
        `[TaskService] Updating name of ${prev_versions.length} previous versions of task ${id}`
      );

      for (const prev_version of prev_versions) {
        prev_version.name = data.name;
        await this.taskRepository.save(prev_version);
      }
    }

    // Validate any dataset references if they're being updated
    if (data.inputDatasets && data.inputDatasets.length > 0) {
      for (const inputDep of data.inputDatasets) {
        const dataset = await this.datasetRepository.findOne({
          where: { id: inputDep.datasetId },
        });
        if (!dataset) {
          throw new Error(
            `Input dataset with id ${inputDep.datasetId} not found`
          );
        }
      }

      // Freeze any tasks whose datasets are now being used as dependencies
      await this.freezeTasksWithDependencies(data.inputDatasets);
    }

    // Add updatedAt timestamp to the update data
    const updateData = {
      ...data,
      updatedAt: new Date(),
    };

    await this.taskRepository.update(id, updateData);
    const updatedTask = await this.findById(id);
    if (updatedTask && !updatedTask.generatedDatasets) {
      updatedTask.generatedDatasets = [];
    }
    return updatedTask as Task;
  }

  async createNewVersion(frozenTask: Task): Promise<Task> {
    console.log(
      `[TaskService] Creating new version from frozen task ${frozenTask.id}`
    );

    const now = new Date();
    const newTask = this.taskRepository.create({
      name: frozenTask.name,
      description: frozenTask.description,
      script: frozenTask.script,
      tags: frozenTask.tags || [],
      status: 'draft',
      version: frozenTask.version + 1,
      inputDatasets: frozenTask.inputDatasets || null,
      rerunAutomatically: frozenTask.rerunAutomatically || false,
      frozenFromTaskId: frozenTask.id, // Link to the original task
      createdAt: now,
      updatedAt: now,
      generatedDatasets: [],
    });

    return await this.taskRepository.save(newTask);
  }

  async delete(id: number): Promise<void> {
    console.log(`[TaskService] Deleting dataset task ${id}`);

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

    await this.taskRepository.delete(id);
  }

  /**
   * Freeze tasks that have datasets being used as dependencies by other tasks
   */
  async freezeTasksWithDependencies(
    inputDatasets: { datasetId: number; version?: number }[]
  ): Promise<void> {
    console.log(
      '[TaskService] Checking for tasks to freeze based on dataset dependencies'
    );

    if (!inputDatasets || inputDatasets.length === 0) {
      return;
    }

    // Get the dataset IDs we're depending on
    const datasetIds = inputDatasets
      .map(input => input.datasetId)
      .filter(id => id > 0);

    if (datasetIds.length === 0) {
      return;
    }

    // Find the source task IDs for these datasets
    const datasetRepository = this.datasetRepository;
    const datasets = await datasetRepository.find({
      where: { id: In(datasetIds) },
      select: ['id', 'sourceTaskId'],
    });

    const sourceTaskIds = [...new Set(datasets.map(d => d.sourceTaskId))];

    if (sourceTaskIds.length === 0) {
      return;
    }

    // Find tasks that are completed but not yet frozen
    const tasksToFreeze = await this.taskRepository.find({
      where: {
        id: In(sourceTaskIds),
        status: 'completed',
      },
    });

    // Freeze these tasks since they now have dependencies
    for (const task of tasksToFreeze) {
      await this.taskRepository.update(task.id, { status: 'frozen' });
      console.log(
        `[TaskService] Froze task ${task.id} ("${task.name}") - datasets now have dependencies`
      );
    }

    if (tasksToFreeze.length > 0) {
      console.log(
        `[TaskService] Froze ${tasksToFreeze.length} task(s) due to new dependencies`
      );
    }
  }

  async execute(id: number): Promise<Run> {
    console.log(`[TaskService] Executing dataset task ${id}`);

    const task = await this.findById(id);
    if (!task) {
      throw new Error('Task not found');
    }

    if (task.status === 'executing') {
      throw new Error('Task is already being executed');
    }

    // Update status to executing using event system
    await this.emitAndPersistTaskExecutionEvent(id, 'status', {
      status: 'executing',
    });

    try {
      // Start execution and return the Run instance immediately
      const run = await this.executeScript(task);
      console.log(`[TaskService] Started execution for task ${id}, run ID: ${run.id}`);
      
      // Set up completion handling in the background
      this.handleExecutionCompletion(task, run.id);
      
      return run;
    } catch (error) {
      await this.emitAndPersistTaskExecutionEvent(id, 'error', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  /**
   * Handle execution completion in the background
   */
  private async handleExecutionCompletion(task: Task, runId: number): Promise<void> {
    try {
      // Monitor the run for completion
      const run = await getRunService().findById(runId);
      if (!run) {
        console.error(`[TaskService] Run ${runId} not found for completion handling`);
        return;
      }

      // Wait for the execution to complete by checking the in-progress tracking
      const checkInterval = setInterval(async () => {
        const currentRun = await getRunService().findById(runId);
        if (!currentRun || currentRun.status !== 'running') {
          clearInterval(checkInterval);
          
          if (currentRun) {
            await this.processExecutionResult(task, currentRun);
          }
        }
      }, 1000); // Check every second

    } catch (error) {
      console.error(`[TaskService] Error in execution completion handling for run ${runId}:`, error);
    }
  }

  /**
   * Process the execution result and create datasets
   */
  private async processExecutionResult(task: Task, run: Run): Promise<void> {
    try {
      if (run.status === 'completed') {
        // Read the stdout to get the execution result
        const stdout = await getRunService().readStdout(run.id);
        if (!stdout) {
          console.error(`[TaskService] No stdout found for completed run ${run.id}`);
          return;
        }

        // Parse the result from stdout
        const result = this.parseExecutionResult(stdout);
        if (!result) {
          console.error(`[TaskService] Failed to parse execution result for run ${run.id}`);
          return;
        }

        // Create datasets from the result
        await this.createDatasetsFromResult(task, result);

        // Update task status to completed
        await this.emitAndPersistTaskExecutionEvent(task.id, 'completed', {
          status: 'completed',
        });

        console.log(`[TaskService] Task ${task.id} completed successfully`);
      } else {
        // Handle error case
        await this.emitAndPersistTaskExecutionEvent(task.id, 'error', {
          error: run.errorMessage || 'Execution failed',
        });
        
        console.error(`[TaskService] Task ${task.id} execution failed: ${run.errorMessage}`);
      }
    } catch (error) {
      console.error(`[TaskService] Error processing execution result for task ${task.id}:`, error);
      await this.emitAndPersistTaskExecutionEvent(task.id, 'error', {
        error: error instanceof Error ? error.message : 'Unknown error processing result',
      });
    }
  }

  /**
   * Parse execution result from stdout
   */
  private parseExecutionResult(stdout: string): any | null {
    try {
      // Look for VORTEX_RESULT in stdout
      const resultMatch = stdout.match(
        /VORTEX_RESULT_START\n([\s\S]*?)\nVORTEX_RESULT_END/
      );

      if (resultMatch && resultMatch[1]) {
        return JSON.parse(resultMatch[1]);
      } else {
        // Fallback to old method for backwards compatibility
        const lines = stdout.trim().split('\n');
        const lastLine = lines[lines.length - 1];
        return JSON.parse(lastLine);
      }
    } catch (parseError) {
      console.error(`[TaskService] Failed to parse execution result:`, parseError);
      return null;
    }
  }

  /**
   * Create datasets from execution result
   */
  private async createDatasetsFromResult(task: Task, result: any): Promise<Dataset[]> {
    const isReExecution = task.status === 'frozen' || task.status === 'completed';
    const datasets: Dataset[] = [];
    let datasetVersion = 1;
    let previousDatasetId: number | null = null;

    if (isReExecution) {
      const existingDatasets = await this.datasetRepository.find({
        where: { sourceTaskId: task.id, status: 'completed' },
        order: { version: 'DESC' },
      });

      if (existingDatasets.length > 0) {
        const latestDataset = existingDatasets[0];
        const resultsAreDifferent = await this.compareDatasetResults(
          latestDataset,
          result
        );

        if (resultsAreDifferent) {
          console.log(
            `[TaskService] Re-execution produced different results, creating new version`
          );
          datasetVersion = latestDataset.version + 1;
          previousDatasetId = latestDataset.id;
        } else {
          console.log(
            `[TaskService] Re-execution produced identical results, returning existing datasets`
          );
          return existingDatasets.filter(
            d => d.version === latestDataset.version
          );
        }
      }
    }

    // Check if we have multiple outputs
    if (result.outputCount && result.outputs && result.outputs.length > 0) {
      // Create multiple datasets
      console.log(
        `[TaskService] Creating ${result.outputs.length} datasets from task outputs`
      );

      for (let i = 0; i < result.outputs.length; i++) {
        const output = result.outputs[i];
        console.log(
          `[TaskService] Creating dataset ${i + 1}/${result.outputs.length}: ${output.name}`
        );

        // Validate required fields
        if (!output.name || output.name.trim() === '') {
          throw new Error(`Dataset ${i + 1} has empty or missing name`);
        }
        if (!output.filePath) {
          throw new Error(
            `Dataset ${i + 1} (${output.name}) has missing file path`
          );
        }

        try {
          const dataset = await this.datasetRepository.save({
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

          console.log(
            `[TaskService] Successfully created dataset ${dataset.id} (${output.name})`
          );
          datasets.push(dataset);
        } catch (saveError) {
          console.error(
            `[TaskService] Failed to save dataset ${output.name}:`,
            saveError
          );
          throw new Error(
            `Failed to save dataset ${output.name}: ${saveError.message}`
          );
        }
      }
    } else {
      // Single output (should not happen with new format, but handle gracefully)
      const dataset = await this.datasetRepository.save({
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

    console.log(
      `[TaskService] Task ${task.id} completed, ${datasets.length} dataset(s) created`
    );

    // Trigger automatic reruns for dependent tasks for each dataset
    for (const dataset of datasets) {
      await this.triggerAutomaticReruns(dataset);
    }

    return datasets;
  }

  /**
   * Cancel a running task execution
   */
  async cancelExecution(runId: number): Promise<boolean> {
    return await getRunService().cancelRun(runId);
  }

  /**
   * Get in-progress runs for monitoring
   */
  getInProgressRuns(): number[] {
    return getRunService().getInProgressRuns();
  }

  private async executeScript(task: Task): Promise<Run> {
    const workingDirectory = configService.getWorkingDirectory();

    // Load input datasets first
    const inputDatasets: any[] = [];
    if (task.inputDatasets && task.inputDatasets.length > 0) {
      for (const inputDep of task.inputDatasets) {
        // Find the dataset (use specific version if requested, otherwise latest)
        const whereCondition: any = { id: inputDep.datasetId };
        if (inputDep.version) {
          whereCondition.version = inputDep.version;
        }

        const dataset = await this.datasetRepository.findOne({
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
    const completeScript = this.buildCompleteScript(
      task,
      inputDatasets,
      workingDirectory
    );

    // Create event callback for the RunService
    const emitEventCallback = async (type: string, data: any) => {
      await this.emitAndPersistTaskExecutionEvent(task.id, type as any, data);
    };

    // Delegate execution to RunService
    return await getRunService().executeScript(
      task,
      inputDatasets,
      completeScript,
      emitEventCallback
    );
  }

  private buildCompleteScript(
    task: Task,
    inputDatasets: any[],
    workingDirectory: string
  ): string {
    const header = this.buildScriptHeader(
      task,
      inputDatasets,
      workingDirectory
    );
    const footer = this.buildScriptFooter(task, workingDirectory);

    // Indent the user script to be inside the try block (4 spaces)
    const indentedScript = task.script
      .split('\n')
      .map(line => (line.trim() ? `    ${line}` : line))
      .join('\n');

    return `${header}

    # USER SCRIPT BEGINS HERE
${indentedScript}
    # USER SCRIPT ENDS HERE

${footer}`;
  }

  private buildScriptHeader(
    task: Task,
    inputDatasets: any[],
    workingDirectory: string
  ): string {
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

  private buildScriptFooter(task: Task, workingDirectory: string): string {
    const datasetsDirectory = configService.getDatasetsDirectory();
    return `
    # Process outputs using utility function
    output_task_result(task, r"${datasetsDirectory}")

except Exception as e:
    handle_script_error(e)`;
  }

  private async compareDatasetResults(
    existingDataset: Dataset,
    newResult: any
  ): Promise<boolean> {
    try {
      // For multiple outputs, we need to compare the entire result set, not just the first output
      if (
        newResult.outputCount &&
        newResult.outputs &&
        newResult.outputs.length > 0
      ) {
        // Get all existing datasets for this task with the same version
        const allExistingDatasets = await this.datasetRepository.find({
          where: {
            sourceTaskId: existingDataset.sourceTaskId,
            version: existingDataset.version,
          },
          order: { id: 'ASC' },
        });

        // If the number of outputs changed, definitely different
        if (allExistingDatasets.length !== newResult.outputs.length) {
          console.log(
            `[TaskService] Output count changed: ${allExistingDatasets.length} -> ${newResult.outputs.length}`
          );
          return true;
        }

        // Compare each output with corresponding existing dataset
        for (let i = 0; i < newResult.outputs.length; i++) {
          const newOutput = newResult.outputs[i];
          const existingDataset = allExistingDatasets[i];

          if (!existingDataset) {
            console.log(
              `[TaskService] Missing existing dataset for output ${i + 1}`
            );
            return true;
          }

          if (
            existingDataset.name !== newOutput.name ||
            existingDataset.description !== newOutput.description ||
            existingDataset.format !== newOutput.format ||
            existingDataset.fileSize !== newOutput.fileSize
          ) {
            console.log(
              `[TaskService] Dataset ${i + 1} (${newOutput.name}) has changed`
            );
            return true;
          }

          const existingTags = [...(existingDataset.tags || [])].sort();
          const newTags = [...(newOutput.tags || [])].sort();
          if (JSON.stringify(existingTags) !== JSON.stringify(newTags)) {
            console.log(
              `[TaskService] Dataset ${i + 1} (${newOutput.name}) tags changed`
            );
            return true;
          }

          if (
            JSON.stringify(existingDataset.schema) !==
            JSON.stringify(newOutput.schema)
          ) {
            console.log(
              `[TaskService] Dataset ${i + 1} (${newOutput.name}) schema changed`
            );
            return true;
          }
        }

        console.log(
          `[TaskService] All ${newResult.outputs.length} outputs are identical to existing datasets`
        );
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

        if (
          JSON.stringify(existingDataset.schema) !==
          JSON.stringify(resultToCompare.schema)
        ) {
          return true;
        }

        return false;
      }
    } catch (error) {
      console.warn(
        '[TaskService] Error comparing datasets, assuming different:',
        error
      );
      return true;
    }
  }

  private async triggerAutomaticReruns(dataset: Dataset): Promise<void> {
    // Find tasks that depend on this dataset and should rerun automatically
    const allTasks = await this.taskRepository.find({
      where: { rerunAutomatically: true },
    });

    // Filter tasks that have this dataset as an input dependency
    const dependentTasks = allTasks.filter(task => {
      if (!task.inputDatasets || task.inputDatasets.length === 0) {
        return false;
      }

      return task.inputDatasets.some(
        inputDep => inputDep.datasetId === dataset.id
      );
    });

    for (const dependentTask of dependentTasks) {
      if (dependentTask.status === 'frozen') {
        try {
          console.log(
            `[TaskService] Triggering automatic rerun for task ${dependentTask.id}`
          );
          await this.execute(dependentTask.id);
        } catch (error) {
          console.warn(
            `[TaskService] Failed to rerun task ${dependentTask.id}:`,
            error
          );
        }
      }
    }
  }

  async triggerAutomaticRerun(datasetId: number): Promise<void> {
    // External method for triggering reruns when datasets are updated
    const dataset = await this.datasetRepository.findOne({
      where: { id: datasetId },
    });

    if (dataset) {
      await this.triggerAutomaticReruns(dataset);
    }
  }
}

let taskServiceInstance: TaskService | null = null;
export function getTaskService(): TaskService {
  if (!taskServiceInstance) {
    taskServiceInstance = new TaskService();
  }
  return taskServiceInstance;
}
