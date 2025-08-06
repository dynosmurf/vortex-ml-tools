import { In, Not, DataSource } from 'typeorm';
import { AppDataSource } from '../data-source';
import { Task, InputDatasetDependency } from '../entities/task.entity';
import { Dataset } from '../entities/dataset.entity';
import { Run } from '../entities/run.entity';

import { configService } from './config.service';
import { getRunService } from './run.service';
import { buildCompleteTaskScript } from './task.templates';
import { buildCompleteVizScript } from './viz.templates';
import { TaskServiceEventEmitter } from './task.events';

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



export class TaskService {
  private dataSource: DataSource;
  private taskEventEmitter: TaskServiceEventEmitter;

  constructor(dataSource?: DataSource) {
    console.log('[TaskService] Initializing TaskService', dataSource);
    this.dataSource = dataSource || AppDataSource;
    this.taskEventEmitter = new TaskServiceEventEmitter();
  }

  private get taskRepository() {
    return this.dataSource.getRepository(Task);
  }

  private get datasetRepository() {
    return this.dataSource.getRepository(Dataset);
  }

  private get runRepository() {
    return this.dataSource.getRepository(Run);
  }

  // Public method to access the event emitter for external subscriptions
  getEventEmitter(): TaskServiceEventEmitter {
    return this.taskEventEmitter;
  }

  private async joinGeneratedDatasets(task: Task): Promise<void> {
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

  private async joinLatestRun(task: Task): Promise<void> {
    try {
      const latestRun = await this.runRepository.findOne({
        where: {
          sourceType: 'task',
          sourceId: task.id,
        },
        order: { id: 'DESC' },
      });
      task.latestRun = latestRun || null;
    } catch (error) {
      console.error(
        `[TaskService] Error loading latest run for task ${task.id}:`,
        error
      );
      task.latestRun = null;
    }
  }

  async listAll(): Promise<Task[]> {
    console.log(`[TaskService] Finding all dataset tasks`);

    const tasks = await this.taskRepository.find({
      order: { createdAt: 'DESC' },
    });

    // Load generated datasets for each task
    for (const task of tasks) {
      await this.joinGeneratedDatasets(task);
      await this.joinLatestRun(task);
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

    // TODO can this be handled with a relation in TypeORM?
    for (const task of tasks) {
      await this.joinGeneratedDatasets(task);
      await this.joinLatestRun(task);
    }

    return tasks;
  }

  async findById(id: number): Promise<Task | null> {
    console.log(`[TaskService] Finding dataset task by id: ${id}`);

    const task = await this.taskRepository.findOne({
      where: { id },
    });

    if (task) {
      await this.joinGeneratedDatasets(task);
      await this.joinLatestRun(task);
    }

    return task;
  }

  private async validateNameProvided(task: Partial<Task>) {
    // Basic validation
    if (!task.name?.trim()) {
      throw new Error('Task name is required');
    }
  }

  private async validateNameUnique(task: Partial<Task>, id?: number) {
    // Make sure we cannot create a task with the same name as an existing one
    let existingTask;
    if (id) {
      existingTask = await this.taskRepository.findOne({
        where: { name: task.name, id: Not(id) },
      });
    } else {
      existingTask = await this.taskRepository.findOne({
        where: { name: task.name },
      });
    }
    if (existingTask) {
      throw new Error(`Task with name ${task.name} already exists`);
    }
  }

  private async validateInputDatasetReferences(task: Partial<Task>) {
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
    }
  }

  async create(data: {
    name: string;
    type?: 'task' | 'viz';
    description: string;
    script: string;
    tags?: string[];
    inputDatasets?: InputDatasetDependency[];
    rerunAutomatically?: boolean;
  }): Promise<Task> {
    console.log(`[TaskService] Creating new task: ${data.name}`);

    const now = new Date();

    // Create the task object
    const taskData = {
      name: data.name,
      type: data.type || 'task',
      description: data.description,
      script: data.script,
      tags: data.tags || [],
      status: 'draft' as const,
      version: 1,
      inputDatasets: data.inputDatasets || [],
      rerunAutomatically: data.rerunAutomatically || false,
      createdAt: now,
      updatedAt: now,
    };

    await this.validateNameProvided(taskData);
    await this.validateNameUnique(taskData);
    await this.validateInputDatasetReferences(taskData);

    const task = this.taskRepository.create(taskData);

    let savedTask = await this.taskRepository.save(task);

    await this.joinGeneratedDatasets(savedTask);
    await this.joinLatestRun(savedTask);

    this.taskEventEmitter.emitCreateEvent(savedTask)

    return savedTask;
  }

  async update(
    id: number,
    taskData: Partial<{
      name: string;
      type: 'task' | 'viz';
      description: string;
      script: string;
      tags: string[];
      inputDatasets: InputDatasetDependency[];
      rerunAutomatically: boolean;
    }>
  ): Promise<Task> {
    console.log(`[TaskService] Updating dataset task ${id}`);

    await this.validateNameProvided(taskData);

    let task = await this.findById(id);
    if (!task) {
      throw new Error('Task not found');
    }

    if (!taskData.name || !taskData.name.trim()) {
      throw new Error('Task name is required');
    }

    if (taskData.name && task.name !== taskData.name) {
      // We are changing the name, ensure we are not changing to a name that already exists
      await this.validateNameUnique(taskData);
    }

    // Validate any dataset references if they're being updated
    if (taskData.inputDatasets && taskData.inputDatasets.length > 0) {
      await this.validateInputDatasetReferences(taskData);
    }

    // Check if task has any generatedDatasets
    await this.joinGeneratedDatasets(task)

    console.log("????", task);

    const prev_versions = await this.taskRepository.find({
      where: { name: task.name },
      order: { version: 'DESC' },
    });

    // task has been executed and produced output it is closed for modification
    if (task.generatedDatasets.length > 0) {
      if (task.status !== 'frozen') {
        await this.updateStatus(task.id, 'frozen')
        task = await this.findById(id);
        if (!task) {
          throw new Error(`Error updating status of task id: ${id} to frozen`);
        }
        console.warn("Task frozen during update operation.")
      }

      // is the task referenced by id the latest version of this task?
      if (prev_versions.length > 0 && prev_versions[0].id === task.id) {
        console.warn(
          `[TaskService] Task ${task.id} is not the latest version, creating a new version instead`
        );
        const newTask = await this.createNewVersion(task, taskData);
        this.taskEventEmitter.emitCreateEvent(newTask);

        // handle previous versions name update
        if (taskData.name.trim() !== task.name.trim()) {
          for (const prev_version of prev_versions) {
            prev_version.name = taskData.name;
            let modifiedNameTask = await this.taskRepository.save(prev_version);
            this.taskEventEmitter.emitUpdateEvent(modifiedNameTask);
          }
        }
        return newTask;
      } else {
        throw new Error(`Task ${task.id} is not the latest version, cannot create new version`);
      }
    }

    // if the task is not frozen and has no generated datasets we can perform the update

    // if the new name is unique we should update this task and all previous versions
    // TODO: Not sure if this is the correct behavior
    // Updating name should update name of all previous versions of this task.

    console.log(
      `[TaskService] Updating name of ${prev_versions.length} previous versions of task ${id}`
    );

    // handle previous versions name update
    if (taskData.name.trim() !== task.name.trim()) {
      for (const prev_version of prev_versions) {
        prev_version.name = taskData.name;
        let modifiedNameTask = await this.taskRepository.save(prev_version);
        console.log("[TaskService] Updated previous version name:", modifiedNameTask.version);
        this.taskEventEmitter.emitUpdateEvent(modifiedNameTask);
      }
    }

    // Add updatedAt timestamp to the update data
    const updateData = {
      ...taskData,
      updatedAt: new Date(),
    };

    // perform update
    await this.taskRepository.update(id, updateData);

    const updatedTask = await this.findById(id);
    if (!updatedTask) {
      throw new Error(`Error updating task id: ${id}`);
    }
    await this.joinGeneratedDatasets(updatedTask);
    await this.joinLatestRun(updatedTask);

    this.taskEventEmitter.emitUpdateEvent(task)
    return updatedTask;
  }

  async updateStatus(id: number, status: Task["status"] ) {
    let task = await this.findById(id);
    if (!task) {
      throw new Error('Task not found');
    }

    if (task.status === status) {
      await this.joinGeneratedDatasets(task);
      await this.joinLatestRun(task);
      return task;
    }

    // Add updatedAt timestamp to the update data
    const updateData = {
      status,
    };

    // perform update
    await this.taskRepository.update(id, updateData);

    const updatedTask = await this.findById(id);
    if (!updatedTask) {
      throw new Error(`Error updating task id: ${id}`);
    }
    await this.joinGeneratedDatasets(updatedTask);
    await this.joinLatestRun(updatedTask);

    this.taskEventEmitter.emitUpdateEvent(task)
    return updatedTask;
  }

  async createNewVersion(frozenTask: Task, updateData: Partial<Task>): Promise<Task> {
    console.log(
      `[TaskService] Creating new version from frozen task ${frozenTask.id}`
    );

    if (frozenTask.status != 'frozen') {
      throw new Error(
        `Attempted to create new version of unfrozen task id:${frozenTask.id}`
      );
    }

    const now = new Date();

    const taskData = {
      name: updateData.name || frozenTask.name,
      type: frozenTask.type,
      description: updateData.description || frozenTask.description,
      script: updateData.script || frozenTask.script,
      tags: updateData.tags || frozenTask.tags || [],
      status: 'draft' as const,
      version: frozenTask.version + 1,
      inputDatasets: updateData.inputDatasets || frozenTask.inputDatasets || [],
      rerunAutomatically: frozenTask.rerunAutomatically || false,
      createdAt: now,
      updatedAt: now,
    }

    await this.validateNameProvided(taskData);
    // Note name does not need to be unique
    await this.validateInputDatasetReferences(taskData);

    const task = this.taskRepository.create(taskData);

    let savedTask = await this.taskRepository.save(task);

    await this.joinGeneratedDatasets(savedTask);
    await this.joinLatestRun(savedTask);

    this.taskEventEmitter.emitCreateEvent(savedTask)

    return savedTask;
  }

  async delete(id: number): Promise<void> {
    console.log(`[TaskService] Deleting dataset task ${id}`);

    const task = await this.findById(id);
    if (!task) {
      throw new Error(`Task not found for delete operation id:${id}`);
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
  
    this.taskEventEmitter.emitDeleteEvent(task)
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

    const workingDirectory = configService.getWorkingDirectory();
    const datasetsDirectory = configService.getDatasetsDirectory();

    // Collect input datasets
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
    let completeScript: string;
    if (task.type === 'task') {
      completeScript = buildCompleteTaskScript(
        task,
        inputDatasets,
        workingDirectory,
        datasetsDirectory
      );
    } else if (task.type === 'viz') {
      completeScript = buildCompleteVizScript(
        task,
        inputDatasets,
        workingDirectory,
        datasetsDirectory
      );
    } else {
      throw new Error(`Invalid task type ${task.type} id: ${task.id}`)
    }

    // Handle run completion
    const handleRunFinish = async (run: Run) => {
      const { status, errorMessage, result } = run;

      console.log(
        `[TaskService] Run finished for task ${task.id} with status: ${status}`
      );


      if ( status === 'error' || status === 'cancelled') {
        let modifiedTask = await this.updateStatus(task.id, 'error')
        this.taskEventEmitter.emitUpdateEvent(modifiedTask);
      }
      if (status ==='completed') {
        let modifiedTask = await this.updateStatus(task.id, 'completed') 
        this.taskEventEmitter.emitUpdateEvent(modifiedTask);
      }

      if (status === 'completed' && result) {
        try {
          console.log(`[TaskService] Creating datasets from result for task ${task.id}, result:`, JSON.stringify(result, null, 2));
          // Create datasets from the result
          await this.createDatasetsFromResult(task, result);
          console.log(`[TaskService] Task ${task.id} completed successfully`);
        } catch (error) {
          console.error(
            `[TaskService] Error processing execution result for task ${task.id}:`,
            error
          );
        }
      } else if (status === 'error') {
        console.error(
          `[TaskService] Task ${task.id} execution failed: ${errorMessage}`
        );
      } else if (status === 'cancelled') {
        // Handle cancellation - keep status as executing or set to draft
        console.log(`[TaskService] Task ${task.id} execution was cancelled`);
      }
    };

    // Delegate execution to RunService
    const run = await getRunService().executeScript(
      task,
      completeScript,
      handleRunFinish
    );

    const modifiedTask = await this.updateStatus(task.id, 'executing');
    this.taskEventEmitter.emitUpdateEvent(modifiedTask);

    console.log(
      `[TaskService] Started execution for task ${id}, run ID: ${run.id}`
    );
    return run;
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

  /**
   * Create datasets from execution result
   */
  private async createDatasetsFromResult(
    task: Task,
    result: any
  ): Promise<Dataset[]> {
    console.log(`[TaskService] createDatasetsFromResult called for task ${task.id}`);
    
    const datasets: Dataset[] = [];
    let datasetVersion = 1;
    let previousDatasetId: number | null = null;

    // Find any existing datasets for this task
    const existingDatasets = await this.datasetRepository.find({
      where: { sourceTaskId: task.id, status: 'completed' },
      order: { version: 'DESC' },
    });

    if (existingDatasets.length > 0) {
      // This is a re-execution of the same task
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
        version: datasetVersion,
        previousDatasetId: previousDatasetId,
      });
      datasets.push(dataset);
    }

    console.log(
      `[TaskService] Task ${task.id} completed, ${datasets.length} dataset(s) created`
    );

    return datasets;
  }

  async getVizHtml(id: number): Promise<string> {
    console.log(`[TaskService] Getting visualization HTML for task ${id}`);

    const task = await this.findById(id);
    if (!task) {
      throw new Error('Task not found');
    }

    // find the latest successful run for this task
    if (task.type !== 'viz') {
      throw new Error('Task is not a visualization task');
    }

    const completedRuns = await this.runRepository.find({
      where: {
        sourceType: 'task',
        sourceId: task.id,
        status: 'completed',
      },
      order: { createdAt: 'DESC' },
    });
       

    if (completedRuns.length === 0) {
      throw new Error('No completed runs found for visualization task');
    } 

    // Get the latest completed run
    // Note: This assumes runs are sorted by createdAt in descending order
    const latestRun = completedRuns[0];

    try {
      // Read the full content of the dataset file as string
      const fs = await import('fs/promises');
      const htmlContent = await fs.readFile(latestRun.result.htmlFilePath, 'utf-8');

      console.log(`[TaskService] Successfully loaded HTML content for task ${id}, length: ${htmlContent.length}`);
      return htmlContent;
    } catch (error) {
      console.error(
        `[TaskService] Failed to read visualization HTML for task ${id}:`,
        error
      );
      throw new Error(
        `Failed to read visualization HTML: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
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
