import { DataSource } from 'typeorm';
import { AppDataSource } from '../data-source';
import { Run } from '../entities/run.entity';
import { Task } from '../entities/task.entity';
import { promises as fs } from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { configService } from './config.service';
import { RunServiceEventEmitter } from './run.events';
import { RunOutputEventEmitter } from './run.output-events';

export type RunEventTypes = 'create' | 'update' | 'finish' | 'delete'

export class RunService {
  private dataSource: DataSource;
  private inProgressRuns: Map<number, { 
    promise: Promise<any>; 
    controller?: AbortController;
    onComplete?: (run: Run) => void;
  }> = new Map();

  private runEventEmitter: RunServiceEventEmitter;
  private runOutputEmitter: RunOutputEventEmitter;

  constructor(dataSource?: DataSource) {
    this.dataSource = dataSource || AppDataSource;
    this.runEventEmitter = new RunServiceEventEmitter()
    this.runOutputEmitter = new RunOutputEventEmitter()
  }

  private get runRepository() {
    return this.dataSource.getRepository(Run);
  }

  /**
   * Create a new run record for a script execution
   */
  async createRun(data: {
    sourceType: 'task' | 'viz';
    sourceId: number;
    scriptPath: string;
    taskVersion?: number;
    metadata?: {
      pythonVersion?: string;
      workingDirectory?: string;
      environmentVariables?: Record<string, string>;
      commandArguments?: string[];
    };
  }): Promise<Run> {
    const now = new Date();
    
    // Create unique paths for stdout and stderr files
    const logsDir = configService.getLogsDirectory();
    await fs.mkdir(logsDir, { recursive: true });
    
    const runTimestamp = now.toISOString().replace(/[:.]/g, '-');
    const baseFileName = `${data.sourceType}-${data.sourceId}-${runTimestamp}`;


    const stdoutPath = path.join(logsDir, `${baseFileName}.stdout.log`);
    const stderrPath = path.join(logsDir, `${baseFileName}.stderr.log`);

    const runData = {
      sourceType: data.sourceType,
      sourceId: data.sourceId,
      taskVersion: data.taskVersion || null,
      status: 'idle' as const,
      startTime: now,
      endTime: null,
      exitCode: null,
      stdoutPath,
      stderrPath,
      scriptPath: data.scriptPath,
      errorMessage: null,
      metadata: data.metadata || {},
      createdAt: now,
      updatedAt: now,
    };

    const run = this.runRepository.create(runData);

    const savedRun =  await this.runRepository.save(run);
    this.runEventEmitter.emitCreateEvent(savedRun);
    return savedRun;
  }

  /**
   * Update a run with completion status
   */
  async completeRun(
    runId: number, 
    data: {
      status: 'completed' | 'error' | 'cancelled';
      exitCode?: number;
      errorMessage?: string;
      result?: any;
    }
  ): Promise<Run> {

    console.log('Completing run with ID:', runId, 'Data:', data);

    const now = new Date();

    let run = await this.findById(runId); 
    if (!run) {
      throw new Error(`Run with ID ${runId} not found`);
    }
    
    // Update run first
    await this.runRepository.update(runId, {
      status: data.status,
      endTime: now,
      exitCode: data.exitCode !== undefined ? data.exitCode : null,
      errorMessage: data.errorMessage || null,
      result: data.result || null,
      updatedAt: now,
    });

    // emit event so listeners can react to run change
    run = await this.findById(runId);
    if (!run) {
      throw new Error(`Run with ID ${runId} not found after update`);
    }

    this.runOutputEmitter.emitStatusEvent(run.id, "stopping")
    this.runEventEmitter.emitExecutionFinishEvent(run);

    const inProgress = this.inProgressRuns.get(runId);
    if (inProgress && inProgress.onComplete) {
      inProgress.onComplete(run)
    }

    // Remove from in-progress tracking
    this.inProgressRuns.delete(runId);
    return run;
  }

  /**
   * Update a run with partial data
   * questionable if this is needed
   */
  async updateRun(runId: number, data: Partial<Run>): Promise<Run> {
    const now = new Date();

    await this.runRepository.update(runId, {
      ...data,
      updatedAt: now,
    });

    const run = await this.findById(runId);
    if (!run) {
      throw new Error(`Run with ID ${runId} not found after update`);
    }
    this.runEventEmitter.emitUpdateEvent(run)
    return run;
  }

  /**
   * Find a run by ID
   */
  async findById(id: number): Promise<Run | null> {
    return await this.runRepository.findOne({
      where: { id },
    });
  }

  /**
   * Find runs by source
   */
  async findBySource(sourceType: 'task' | 'viz', sourceId: number): Promise<Run[]> {
    return await this.runRepository.find({
      where: { sourceType, sourceId },
      order: { startTime: 'DESC' },
    });
  }

  /**
   * Find runs for all versions of a task by task name
   */
  async findByTaskName(taskName: string): Promise<Run[]> {
    // Get all task IDs for this task name
    const taskRepository = this.dataSource.getRepository(Task);
    const tasks = await taskRepository.find({
      where: { name: taskName },
      select: ['id']
    });
    
    if (tasks.length === 0) {
      return [];
    }
    
    const taskIds = tasks.map(task => task.id);
    
    return await this.runRepository
      .createQueryBuilder('run')
      .where('run.sourceType = :sourceType', { sourceType: 'task' })
      .andWhere('run.sourceId IN (:...taskIds)', { taskIds })
      .orderBy('run.startTime', 'DESC')
      .getMany();
  }

  /**
   * Get all runs with optional filtering
   */
  async listAll(options?: {
    sourceType?: 'task' | 'viz';
    status?: 'running' | 'completed' | 'error' | 'cancelled';
    limit?: number;
  }): Promise<Run[]> {
    const queryBuilder = this.runRepository.createQueryBuilder('run');

    if (options?.sourceType) {
      queryBuilder.andWhere('run.sourceType = :sourceType', { sourceType: options.sourceType });
    }

    if (options?.status) {
      queryBuilder.andWhere('run.status = :status', { status: options.status });
    }

    queryBuilder.orderBy('run.startTime', 'DESC');

    if (options?.limit) {
      queryBuilder.limit(options.limit);
    }

    return await queryBuilder.getMany();
  }

  /**
   * Get currently running executions
   */
  async getRunning(): Promise<Run[]> {
    return await this.runRepository.find({
      where: { status: 'running' },
      order: { startTime: 'DESC' },
    });
  }

  /**
   * Cancel a running execution
   */
  async cancelRun(runId: number): Promise<boolean> {
    const inProgress = this.inProgressRuns.get(runId);

    // Signal cancellation if controller exists
    if (inProgress && inProgress.controller) {
      inProgress.controller.abort();
    }

    // we cancel after checking for the run, just in case a run was somehow 
    // deleted before process exits

    const run = await this.findById(runId)
    if (!run) {
      throw new Error(`Run not found for id ${runId}`)
    }

    if (run.status !== 'running') {
      throw new Error(`Attempt to cancel run with status ${run.status} id: ${run.id}`)
    }

    // Update run status to cancelled
    await this.completeRun(runId, {
      status: 'cancelled',
      exitCode: -1,
      errorMessage: 'Execution cancelled by user',
    });

    return true;
  }

  /**
   * Cancel all running executions
   */
  async cancelAllRuns(): Promise<number> {
    const procRunIds = Array.from(this.inProgressRuns.keys());
    const dbRunIds = (await this.getRunning()).map((run) => run.id);

    const uniqueIds = new Set([...procRunIds, ...dbRunIds])

    let cancelledCount = 0;

    for (const runId of uniqueIds) {
      try {
        const cancelled = await this.cancelRun(runId);
        if (cancelled) {
          cancelledCount++;
        }
      } catch {
        console.log("Attempted to cancel run but failed runId: ${runId}")
      }
    }

    return cancelledCount;
  }

  /**
   * Read stdout content from a run
   */
  async readStdout(runId: number): Promise<string | null> {
    const run = await this.findById(runId);
    if (!run || !run.stdoutPath) {
      return null;
    }

    try {
      return await fs.readFile(run.stdoutPath, 'utf-8');
    } catch (error) {
      console.warn(`Failed to read stdout for run ${runId}:`, error);
      return null;
    }
  }

  /**
   * Read stderr content from a run
   */
  async readStderr(runId: number): Promise<string | null> {
    const run = await this.findById(runId);
    if (!run || !run.stderrPath) {
      return null;
    }

    try {
      return await fs.readFile(run.stderrPath, 'utf-8');
    } catch (error) {
      console.warn(`Failed to read stderr for run ${runId}:`, error);
      return null;
    }
  }

  /**
   * Execute a Python script for a task and track the execution
   * Returns the Run instance immediately without waiting for completion
   */
  async executeScript(
    task: Task,
    completeScript: string,
    onComplete?: (run: Run) => void
  ): Promise<Run> {
    // Create a run to track this execution

    const scriptsDir = configService.getScriptsDirectory();
    const scriptPath = path.join(
      scriptsDir,
      `task-${task.id}-${Date.now()}.py`
    );

    await fs.mkdir(scriptsDir, { recursive: true });

    console.log('[RunService] Writing script to:', scriptPath);
    await fs.writeFile(scriptPath, completeScript);

    const run = await this.createRun({
      sourceType: 'task',
      sourceId: task.id,
      scriptPath,
      taskVersion: task.version,
      metadata: {
        workingDirectory: configService.getWorkingDirectory(),
        pythonVersion: configService.getPythonExecutable(),
      },
    });

    // Start execution asynchronously and track it
    // NOTE: no await here since we want to return the run to the api user
    const executionPromise = this._executeScriptAsync(run, task, completeScript);

    // Track the in-progress execution
    this.inProgressRuns.set(run.id, { promise: executionPromise, onComplete });

    // Return the run immediately
    return run;
  }

  /**
   * Internal method to handle the actual script execution
   */
  private async _executeScriptAsync(
    run: Run,
    task: Task,
    completeScript: string
  ): Promise<any> {
    try {
      const workingDirectory = configService.getWorkingDirectory();
      const scriptsDir = configService.getScriptsDirectory();
      await fs.mkdir(scriptsDir, { recursive: true });

      const scriptPath = run.scriptPath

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

      const stdoutFile = await fs.open(run.stdoutPath, 'a');
      const stderrFile = await fs.open(run.stderrPath, 'a');

      const stdoutStream = stdoutFile.createWriteStream();
      const stderrStream = stderrFile.createWriteStream();

      return new Promise((resolve, reject) => {
        const controller = new AbortController();
        
        // Update the in-progress tracking with the controller
        const inProgress = this.inProgressRuns.get(run.id);
        if (inProgress) {
          inProgress.controller = controller;
        }

        this.runOutputEmitter.emitStatusEvent(run.id, "starting");

        const pythonProcess = spawn(pythonExecutable, ['-u', scriptPath], {
          stdio: ['pipe', 'pipe', 'pipe'],
          env: envVars,
          cwd: workingDirectory,
          timeout: executionTimeout,
          signal: controller.signal,
        });

        pythonProcess.stderr.pipe(stderrStream);

        let stdoutLineBuffer = '';
        let stderrLineBuffer = '';
        let inResultPortion = false;
        let resultLineBuffer = '';

        // Handle cancellation
        controller.signal.addEventListener('abort', () => {
          pythonProcess.kill('SIGTERM');
        });

        pythonProcess.stdout.on('data', async data => {
          const output = data.toString();

          // Handle partial lines across chunks
          let lines = (stdoutLineBuffer + output).split('\n');
          // Save the last partial line for the next chunk
          stdoutLineBuffer = lines.pop() ?? '';

          for (const line of lines) {
            // we want to filter the result output from the event stream
            if (line.startsWith('VORTEX_RESULT_START')) {
              inResultPortion = true;
            } else if (line.startsWith('VORTEX_RESULT_END')) {
              inResultPortion = false;
            } else if (inResultPortion) {
              resultLineBuffer += line;
            } else {
              this.runOutputEmitter.emitStdOutEvent(run.id, line)
              stdoutStream.write(line + '\n', 'utf-8')
            }
          }
        });

        pythonProcess.stderr.on('data', async data => {
          const output = data.toString()

          let lines = (stderrLineBuffer + output).split('\n')
          stderrLineBuffer = lines.pop() ?? '';

          for (const line of lines) {
            this.runOutputEmitter.emitStdErrEvent(run.id, line)
            stderrStream.write(line + '\n', 'utf-8')
          }
        });

        pythonProcess.on('close', async code => {
          // Emit any remaining buffered partial line as the last line
          if (stdoutLineBuffer.length > 0) {
            this.runOutputEmitter.emitStdOutEvent(run.id, stdoutLineBuffer);
          }

          if (stderrLineBuffer.length > 0) {
            this.runOutputEmitter.emitStdErrEvent(run.id, stderrLineBuffer);
          }

          if (code !== 0) {
            // Complete run with error
            let modifiedRun = await this.completeRun(run.id, {
              status: 'error',
              exitCode: code || -1,
              errorMessage: `Script execution failed: ${code}`,
            });
            resolve(modifiedRun)
            return;
          }

          try {

            if (resultLineBuffer) {
              const result = JSON.parse(resultLineBuffer);
              if (result.success) {
                // Complete run successfully
                let modifiedRun = await this.completeRun(run.id, {
                  status: 'completed',
                  exitCode: 0,
                  result
                });
                resolve(modifiedRun);
                return
              } else {
                // Complete run with error
                let modifiedRun = await this.completeRun(run.id, {
                  status: 'error',
                  exitCode: 1,
                  errorMessage: result.error || 'Script execution failed',
                  result
                });
                resolve(modifiedRun)
                return
              }
            } else {
              // Complete run successfully
              let modifiedRun = await this.completeRun(run.id, {
                status: 'completed',
                exitCode: 0,
              });
              resolve(modifiedRun);
              return
            }
          } catch (parseError) {
            // Complete run with error
            let modifiedRun = await this.completeRun(run.id, {
              status: 'error',
              exitCode: 1,
              errorMessage: `Failed to parse script output: ${parseError.message}\nOutput: ${resultLineBuffer}`,
            });
            resolve(modifiedRun)
            return
          }
        });

        pythonProcess.on('error', async error => {
          // Complete run with error
          let modifiedRun = await this.completeRun(run.id, {
            status: 'error',
            exitCode: -1,
            errorMessage: `Failed to start Python process: ${error.message}`,
          });
          resolve(modifiedRun)
          return
        });
      });
    } catch (error) {
      // If there's an error before execution starts, complete the run with error
      await this.completeRun(run.id, {
        status: 'error',
        exitCode: -1,
        errorMessage:
          error instanceof Error ? error.message : 'Unknown error occurred',
      });
      throw error;
    }
  }

  // Public methods to access event emitters for external subscriptions
  getRunEventEmitter(): RunServiceEventEmitter {
    return this.runEventEmitter;
  }

  getOutputEventEmitter(): RunOutputEventEmitter {
    return this.runOutputEmitter;
  }
}

let runServiceInstance: RunService | null = null;
export function getRunService(): RunService {
  if (!runServiceInstance) {
    runServiceInstance = new RunService();
  }
  return runServiceInstance;
}
