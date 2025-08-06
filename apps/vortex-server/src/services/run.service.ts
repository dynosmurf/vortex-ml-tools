import { DataSource } from 'typeorm';
import { AppDataSource } from '../data-source';
import { Run } from '../entities/run.entity';
import { Task } from '../entities/task.entity';
import { promises as fs } from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { EventEmitter } from 'events';
import { configService } from './config.service';


export class RunService {
  private dataSource: DataSource;
  private inProgressRuns: Map<number, { promise: Promise<any>; controller?: AbortController }> = new Map();
  private runEventEmitters: Map<number, EventEmitter> = new Map();

  constructor(dataSource?: DataSource) {
    this.dataSource = dataSource || AppDataSource;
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
    scriptPath?: string;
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
      status: 'running' as const,
      startTime: now,
      endTime: null,
      exitCode: null,
      stdoutPath,
      stderrPath,
      scriptPath: data.scriptPath || null,
      errorMessage: null,
      metadata: data.metadata || null,
      createdAt: now,
      updatedAt: now,
    };

    const run = this.runRepository.create(runData);
    return await this.runRepository.save(run);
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
    }
  ): Promise<Run> {
    const now = new Date();
    
    await this.runRepository.update(runId, {
      status: data.status,
      endTime: now,
      exitCode: data.exitCode !== undefined ? data.exitCode : null,
      errorMessage: data.errorMessage || null,
      updatedAt: now,
    });

    const run = await this.findById(runId);
    if (!run) {
      throw new Error('Run not found after update');
    }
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
   * Update a run with partial data
   */
  async updateRun(runId: number, data: Partial<Run>): Promise<Run> {
    const now = new Date();
    
    await this.runRepository.update(runId, {
      ...data,
      updatedAt: now,
    });

    const run = await this.findById(runId);
    if (!run) {
      throw new Error('Run not found after update');
    }
    return run;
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
  async getRunningExecutions(): Promise<Run[]> {
    return await this.runRepository.find({
      where: { status: 'running' },
      order: { startTime: 'DESC' },
    });
  }

  /**
   * Get in-progress runs that can be cancelled
   */
  getInProgressRuns(): number[] {
    return Array.from(this.inProgressRuns.keys());
  }

  /**
   * Cancel a running execution
   */
  async cancelRun(runId: number): Promise<boolean> {
    const inProgress = this.inProgressRuns.get(runId);
    if (!inProgress) {
      return false;
    }

    // Signal cancellation if controller exists
    if (inProgress.controller) {
      inProgress.controller.abort();
    }

    // Update run status to cancelled
    await this.completeRun(runId, {
      status: 'cancelled',
      exitCode: -1,
      errorMessage: 'Execution cancelled by user',
    });

    // Remove from in-progress tracking
    this.inProgressRuns.delete(runId);
    return true;
  }

  /**
   * Cancel all running executions
   */
  async cancelAllRuns(): Promise<number> {
    const runIds = Array.from(this.inProgressRuns.keys());
    let cancelledCount = 0;

    for (const runId of runIds) {
      const cancelled = await this.cancelRun(runId);
      if (cancelled) {
        cancelledCount++;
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
   * Append content to stdout file
   */
  async appendStdout(runId: number, content: string): Promise<void> {
    const run = await this.findById(runId);
    if (!run || !run.stdoutPath) {
      throw new Error('Run not found or stdout path not set');
    }

    try {
      await fs.appendFile(run.stdoutPath, content);
    } catch (error) {
      console.error(`Failed to append to stdout for run ${runId}:`, error);
    }
  }

  /**
   * Append content to stderr file
   */
  async appendStderr(runId: number, content: string): Promise<void> {
    const run = await this.findById(runId);
    if (!run || !run.stderrPath) {
      throw new Error('Run not found or stderr path not set');
    }

    try {
      await fs.appendFile(run.stderrPath, content);
    } catch (error) {
      console.error(`Failed to append to stderr for run ${runId}:`, error);
    }
  }

  /**
   * Execute a Python script for a task and track the execution
   * Returns the Run instance immediately without waiting for completion
   */
  async executeScript(
    task: Task,
    inputDatasets: any[],
    completeScript: string,
    emitEventCallback: (type: string, data: any) => Promise<void>
  ): Promise<Run> {
    // Create a run to track this execution
    const run = await this.createRun({
      sourceType: 'task',
      sourceId: task.id,
      metadata: {
        workingDirectory: configService.getWorkingDirectory(),
        pythonVersion: configService.getPythonExecutable(),
      },
    });

    // Create and store an EventEmitter for this run
    this.runEventEmitters.set(run.id, new EventEmitter());

    // Start execution asynchronously and track it
    const executionPromise = this._executeScriptAsync(run, task, completeScript);
    // Track the in-progress execution
    this.inProgressRuns.set(run.id, { promise: executionPromise });

    // Handle completion/cleanup when the execution finishes
    executionPromise
      .then(async (result) => {
        // On success, ensure run is marked completed (if not already)
        const updatedRun = await this.findById(run.id);
        if (updatedRun && updatedRun.status === 'running') {
          await this.completeRun(run.id, {
            status: 'completed',
            exitCode: 0,
          });
        }
      })
      .catch(async (error) => {
        // On error, ensure run is marked error (if not already/cancelled)
        const updatedRun = await this.findById(run.id);
        if (updatedRun && updatedRun.status === 'running') {
          await this.completeRun(run.id, {
            status: 'error',
            exitCode: -1,
            errorMessage: error instanceof Error ? error.message : String(error),
          });
        }
      })
      .finally(() => {
        // Remove from in-progress tracking and clean up emitter when done
        this.inProgressRuns.delete(run.id);
        this.runEventEmitters.delete(run.id);
      });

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
      // Get the EventEmitter for this run
      const runEmitter = this.runEventEmitters.get(run.id);

      if (!runEmitter) {
        throw new Error(`No event emitter found for run ${run.id}`);
      }

      const workingDirectory = configService.getWorkingDirectory();
      const scriptsDir = configService.getScriptsDirectory();
      await fs.mkdir(scriptsDir, { recursive: true });

      const scriptPath = path.join(
        scriptsDir,
        `task-${task.id}-${Date.now()}.py`
      );

      console.log('[RunService] Writing script to:', scriptPath);
      await fs.writeFile(scriptPath, completeScript);

      // Update the run with the script path
      await this.updateRun(run.id, { scriptPath });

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
        const controller = new AbortController();
        
        // Update the in-progress tracking with the controller
        const inProgress = this.inProgressRuns.get(run.id);
        if (inProgress) {
          inProgress.controller = controller;
        }

        const pythonProcess = spawn(pythonExecutable, ['-u', scriptPath], {
          stdio: ['pipe', 'pipe', 'pipe'],
          env: envVars,
          cwd: workingDirectory,
          timeout: executionTimeout,
          signal: controller.signal,
        });

        let stdout = '';
        let stderr = '';
        let stdoutLineBuffer = '';

        // Handle cancellation
        controller.signal.addEventListener('abort', () => {
          pythonProcess.kill('SIGTERM');
          reject(new Error('Execution cancelled'));
        });

        pythonProcess.stdout.on('data', async data => {
          const output = data.toString();
          stdout += output;

          // Handle partial lines across chunks
          let lines = (stdoutLineBuffer + output).split('\n');
          // Save the last partial line for the next chunk
          stdoutLineBuffer = lines.pop() ?? '';

          for (const line of lines) {
            if (line.startsWith('VORTEX_STATUS:')) {
              const statusMessage = line.replace('VORTEX_STATUS:', '');
              runEmitter.emit('status', {
                type: 'status',
                data: { status: 'executing', output: `[STATUS] ${statusMessage}` },
                timestamp: new Date(),
              });
            } else {
              console.log(`[RunService] Output: ${line}`);
              runEmitter.emit('output', {
                type: 'output',
                data: { output: line },
                timestamp: new Date(),
              });
            }
          }

          await this.appendStdout(run.id, output);
        });

        pythonProcess.stderr.on('data', async data => {
          const errorOutput = data.toString();
          stderr += errorOutput;

          // Write to run log file
          await this.appendStderr(run.id, errorOutput);
  
          runEmitter.emit('error', {
            type: 'error',
            data: { output: `[ERROR] ${errorOutput}` },
            timestamp: new Date(),
          });
        });

        pythonProcess.on('close', async code => {
            // Emit any remaining buffered partial line as the last line
            if (stdoutLineBuffer.length > 0) {
              runEmitter.emit('output', {
                type: 'output',
                data: { output: stdoutLineBuffer },
                timestamp: new Date(),
              });
            }
            runEmitter.emit('completed', {
              type: 'completed',
              data: { status: code === 0 ? 'completed' : 'error', exitCode: code },
              timestamp: new Date(),
            });

          if (code !== 0) {
            // Complete run with error
            await this.completeRun(run.id, {
              status: 'error',
              exitCode: code || -1,
              errorMessage: `Script execution failed: ${stdout}, ${stderr}`,
            });

      
            reject(new Error(`Script execution failed: ${stdout}, ${stderr}`));
            return;
          }

          try {
            // Look for VORTEX_RESULT in stdout
            const resultMatch = stdout.match(
              /VORTEX_RESULT_START\n([\s\S]*?)\nVORTEX_RESULT_END/
            );

            if (resultMatch && resultMatch[1]) {
              const result = JSON.parse(resultMatch[1]);
              if (result.success) {
                // Complete run successfully
                await this.completeRun(run.id, {
                  status: 'completed',
                  exitCode: 0,
                });
                resolve(result);
              } else {
                // Complete run with error
                await this.completeRun(run.id, {
                  status: 'error',
                  exitCode: 1,
                  errorMessage: result.error || 'Script execution failed',
                });
                reject(new Error(result.error || 'Script execution failed'));
              }
            } else {
              // Complete run successfully
              await this.completeRun(run.id, {
                status: 'completed',
                exitCode: 0,
              });
              resolve(null);
            }
          } catch (parseError) {
            // Complete run with error
            await this.completeRun(run.id, {
              status: 'error',
              exitCode: 1,
              errorMessage: `Failed to parse script output: ${parseError.message}\nOutput: ${stdout}`,
            });
            reject(
              new Error(
                `Failed to parse script output: ${parseError.message}\nOutput: ${stdout}`
              )
            );
          }
        });

        pythonProcess.on('error', async error => {
          // Complete run with error
          await this.completeRun(run.id, {
            status: 'error',
            exitCode: -1,
            errorMessage: `Failed to start Python process: ${error.message}`,
          });

          runEmitter.emit('error', {
            type: 'error',
            data: { error: `Failed to start Python process: ${error.message}` },
            timestamp: new Date(),
          });
          reject(new Error(`Failed to start Python process: ${error.message}`));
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
      console.log("Throwing error:", error);
      throw error;
    }
  }

  /**
   * Delete old runs and their log files
   */
  async cleanupOldRuns(olderThanDays: number = 30): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

    const oldRuns = await this.runRepository
      .createQueryBuilder('run')
      .where('run.startTime < :cutoffDate', { cutoffDate: cutoffDate.toISOString() })
      .andWhere('run.status != :running', { running: 'running' })
      .getMany();

    let deletedCount = 0;

    for (const run of oldRuns) {
      try {
        // Delete log files
        if (run.stdoutPath) {
          await fs.unlink(run.stdoutPath).catch(() => {});
        }
        if (run.stderrPath) {
          await fs.unlink(run.stderrPath).catch(() => {});
        }

        // Delete run record
        await this.runRepository.delete(run.id);
        deletedCount++;
      } catch (error) {
        console.warn(`Failed to cleanup run ${run.id}:`, error);
      }
    }

    return deletedCount;
  }
}

let runServiceInstance: RunService | null = null;
export function getRunService(): RunService {
  if (!runServiceInstance) {
    runServiceInstance = new RunService();
  }
  return runServiceInstance;
}
