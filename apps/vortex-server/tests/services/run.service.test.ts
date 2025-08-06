import { DataSource } from 'typeorm';
import { getTestDataSource } from '../setup/test-setup';
import { RunService } from '../../src/services/run.service';
import { Run } from '../../src/entities/run.entity';
import { Task } from '../../src/entities/task.entity';
import { spawn } from 'child_process';
import { EventEmitter } from 'events';

// Mock child_process spawn
jest.mock('child_process', () => ({
  spawn: jest.fn(),
}));


const mockSpawn = spawn as jest.MockedFunction<typeof spawn>;

// Patch mockSpawn to set the signal property on the returned mock process
mockSpawn.mockImplementation((...args: any[]) => {
  // Find the options argument (last argument)
  const options = args[args.length - 1];
  const mockProcess = createMockProcess();
  if (options && options.signal) {
    // Directly assign the signal and always register the abort event
    mockProcess._signal = options.signal;
    if (typeof options.signal.addEventListener === 'function') {
      options.signal.addEventListener('abort', () => {
        mockProcess.kill('SIGTERM');
      });
    }
  }
  return mockProcess;
});

// Helper function to create a mock child process
function createMockProcess() {
  const mockProcess = new EventEmitter() as any;
  mockProcess.stdout = new EventEmitter();
  mockProcess.stderr = new EventEmitter();
  mockProcess.kill = jest.fn().mockReturnValue(true);
  mockProcess.pid = Math.floor(Math.random() * 10000);

  // Support for abort signal
  Object.defineProperty(mockProcess, 'signal', {
    set(signal) {
      if (signal && typeof signal.addEventListener === 'function') {
        signal.addEventListener('abort', () => {
          mockProcess.kill('SIGTERM');
        });
      }
    },
    configurable: true,
  });

  // Store references to event handlers for manual triggering
  const originalEmit = mockProcess.emit.bind(mockProcess);
  const originalStdoutEmit = mockProcess.stdout.emit.bind(mockProcess.stdout);
  const originalStderrEmit = mockProcess.stderr.emit.bind(mockProcess.stderr);

  mockProcess.emit = jest.fn(originalEmit);
  mockProcess.stdout.emit = jest.fn(originalStdoutEmit);
  mockProcess.stderr.emit = jest.fn(originalStderrEmit);

  // eslint-disable-next-line no-console
  console.log('Mock process created:', mockProcess.pid);

  return mockProcess;
}

// Helper function to simulate process completion
async function simulateProcessCompletion(
  mockProcess: any,
  exitCode: number = 0,
  stdout: string = '',
  stderr: string = ''
) {
  // Use the original emit functions to actually trigger events
  const originalEmit = mockProcess.emit.getMockImplementation() || mockProcess.emit;
  const originalStdoutEmit = mockProcess.stdout.emit.getMockImplementation() || mockProcess.stdout.emit;
  const originalStderrEmit = mockProcess.stderr.emit.getMockImplementation() || mockProcess.stderr.emit;
  
  // Simulate some async delay
  await new Promise(resolve => setTimeout(resolve, 1));
  
  if (stdout) {
    originalStdoutEmit.call(mockProcess.stdout, 'data', stdout);
  }
  
  if (stderr) {
    originalStderrEmit.call(mockProcess.stderr, 'data', stderr);
  }
  
  // Simulate process close
  originalEmit.call(mockProcess, 'close', exitCode);
  
  // Give time for event handlers to process
  await new Promise(resolve => setTimeout(resolve, 10));
}

describe('RunService Integration Tests', () => {
  let dataSource: DataSource;
  let runService: RunService;

  beforeAll(async () => {
    dataSource = await getTestDataSource();
  });

  beforeEach(async () => {
    runService = new RunService(dataSource);

    // Clean up any existing runs
    const runRepository = dataSource.getRepository(Run);
    await runRepository.clear();

    // Reset mockSpawn to default implementation
    mockSpawn.mockReset();
  });

  afterAll(async () => {
    await dataSource.destroy();
  });

  describe('createRun', () => {
    it('should create a new run record', async () => {
      const runData = {
        sourceType: 'task' as const,
        sourceId: 123,
        metadata: {
          workingDirectory: '/test/dir',
          pythonVersion: 'python3',
        },
      };

      const run = await runService.createRun(runData);

      expect(run).toBeDefined();
      expect(run.id).toBeDefined();
      expect(run.sourceType).toBe('task');
      expect(run.sourceId).toBe(123);
      expect(run.status).toBe('running');
      expect(run.startTime).toBeDefined();
      expect(run.endTime).toBeNull();
      expect(run.exitCode).toBeNull();
      expect(run.stdoutPath).toBeDefined();
      expect(run.stderrPath).toBeDefined();
      expect(run.metadata).toEqual(runData.metadata);
      expect(run.createdAt).toBeDefined();
      expect(run.updatedAt).toBeDefined();
    });

    it('should create unique log file paths', async () => {
      const runData1 = {
        sourceType: 'task' as const,
        sourceId: 123,
      };

      const runData2 = {
        sourceType: 'viz' as const,
        sourceId: 456,
      };

      const run1 = await runService.createRun(runData1);
      const run2 = await runService.createRun(runData2);

      expect(run1.stdoutPath).not.toBe(run2.stdoutPath);
      expect(run1.stderrPath).not.toBe(run2.stderrPath);
      expect(run1.stdoutPath).toContain('task-123');
      expect(run2.stdoutPath).toContain('viz-456');
    });
  });

  describe('completeRun', () => {
    it('should complete a run with success status', async () => {
      const run = await runService.createRun({
        sourceType: 'task',
        sourceId: 123,
      });

      const completedRun = await runService.completeRun(run.id, {
        status: 'completed',
        exitCode: 0,
      });

      expect(completedRun.status).toBe('completed');
      expect(completedRun.exitCode).toBe(0);
      expect(completedRun.endTime).toBeDefined();
      expect(completedRun.errorMessage).toBeNull();
    });

    it('should complete a run with error status', async () => {
      const run = await runService.createRun({
        sourceType: 'task',
        sourceId: 123,
      });

      const completedRun = await runService.completeRun(run.id, {
        status: 'error',
        exitCode: 1,
        errorMessage: 'Test error occurred',
      });

      expect(completedRun.status).toBe('error');
      expect(completedRun.exitCode).toBe(1);
      expect(completedRun.endTime).toBeDefined();
      expect(completedRun.errorMessage).toBe('Test error occurred');
    });
  });

  describe('findById', () => {
    it('should find a run by ID', async () => {
      const run = await runService.createRun({
        sourceType: 'task',
        sourceId: 123,
      });

      const foundRun = await runService.findById(run.id);

      expect(foundRun).toBeDefined();
      expect(foundRun!.id).toBe(run.id);
      expect(foundRun!.sourceType).toBe('task');
      expect(foundRun!.sourceId).toBe(123);
    });

    it('should return null for non-existent run', async () => {
      const foundRun = await runService.findById(999);
      expect(foundRun).toBeNull();
    });
  });

  describe('updateRun', () => {
    it('should update run with script path', async () => {
      const run = await runService.createRun({
        sourceType: 'task',
        sourceId: 123,
      });

      // Add a small delay to ensure different timestamps
      await new Promise(resolve => setTimeout(resolve, 5));

      const updatedRun = await runService.updateRun(run.id, {
        scriptPath: '/test/script.py',
      });

      expect(updatedRun.scriptPath).toBe('/test/script.py');
      expect(updatedRun.updatedAt.getTime()).toBeGreaterThan(run.updatedAt.getTime());
    });
  });

  describe('log streaming', () => {
    it('should append stdout output', async () => {
      const run = await runService.createRun({
        sourceType: 'task',
        sourceId: 123,
      });

      await runService.appendStdout(run.id, 'Test output line 1\n');
      await runService.appendStdout(run.id, 'Test output line 2\n');

      // Note: In a real test, you'd check the file content
      // For now, we just verify the method doesn't throw
      expect(true).toBe(true);
    });

    it('should append stderr output', async () => {
      const run = await runService.createRun({
        sourceType: 'task',
        sourceId: 123,
      });

      await runService.appendStderr(run.id, 'Error output line 1\n');
      await runService.appendStderr(run.id, 'Error output line 2\n');

      // Note: In a real test, you'd check the file content
      // For now, we just verify the method doesn't throw
      expect(true).toBe(true);
    });
  });

  describe('executeScript', () => {
    afterEach(async () => {
      // Clean up generated log and script files after each test
      const fs = require('fs').promises;
      const path = require('path');
      const configService = require('../../src/services/config.service').configService;
      const logsDir = configService.getLogsDirectory();
      const scriptsDir = configService.getScriptsDirectory();
      // Remove all files in logsDir and scriptsDir
      for (const dir of [logsDir, scriptsDir]) {
        try {
          const files = await fs.readdir(dir);
          for (const file of files) {
            await fs.unlink(path.join(dir, file));
          }
        } catch (e) {}
      }
    });
    let mockTask: Task;
    let mockEmitCallback: jest.MockedFunction<(type: string, data: any) => Promise<void>>;

    beforeEach(() => {
      // Create a mock task
      mockTask = {
        id: 1,
        name: 'Test Task',
        description: 'Test task description',
        script: 'print("Hello World")',
        status: 'draft',
      } as Task;

      // Create mock emit callback
      mockEmitCallback = jest.fn().mockResolvedValue(undefined);

      // Reset all mocks
      mockSpawn.mockClear();
    });

    it('should create run and return immediately without waiting for completion', async () => {
      const mockProcess = createMockProcess();
      mockSpawn.mockReturnValue(mockProcess);

      const inputDatasets: any[] = [];
      const completeScript = 'print("test script")';

      // Call executeScript
      const run = await runService.executeScript(
        mockTask,
        inputDatasets,
        completeScript,
        mockEmitCallback
      );

      // Should return immediately with a run
      expect(run).toBeDefined();
      expect(run.id).toBeDefined();
      expect(run.sourceType).toBe('task');
      expect(run.sourceId).toBe(mockTask.id);
      expect(run.status).toBe('running');

      // Should track the run as in-progress
      expect(runService.getInProgressRuns()).toContain(run.id);

      // Wait a bit to let the async execution start
      await new Promise(resolve => setTimeout(resolve, 50));

      // Should have started the process
      expect(mockSpawn).toHaveBeenCalledWith(
        expect.any(String), // python executable
        [expect.stringContaining('task-1-')], // script path
        expect.objectContaining({
          stdio: ['pipe', 'pipe', 'pipe'],
          env: expect.objectContaining({
            TASK_ID: '1',
            TASK_NAME: 'Test Task',
          }),
          timeout: expect.any(Number),
          signal: expect.any(AbortSignal),
        })
      );

      // Cleanup - simulate process completion to avoid hanging
      await simulateProcessCompletion(mockProcess, 0, '{"success": true}');
    });

    it('should handle successful script execution', async () => {
      const mockProcess = createMockProcess();
      mockSpawn.mockReturnValue(mockProcess);

      const run = await runService.executeScript(
        mockTask,
        [],
        'print("test")',
        mockEmitCallback
      );

      // Wait for the async execution to start
      await new Promise(resolve => setTimeout(resolve, 50));

      // Simulate successful execution with new VORTEX_RESULT format
      const resultJson = JSON.stringify({
        success: true,
        outputCount: 1,
        outputs: [{
          name: 'test_dataset',
          filePath: '/test/output.csv',
          format: 'csv',
        }],
        executionTime: 1.5,
      });
      const stdout = `VORTEX_RESULT_START\n${resultJson}\nVORTEX_RESULT_END`;
      await simulateProcessCompletion(mockProcess, 0, stdout);

      // Check that run was completed and persisted with correct status
      const updatedRun = await runService.findById(run.id);
      expect(updatedRun).toBeDefined();
      expect(updatedRun?.status).toBe('completed');
      expect(updatedRun?.exitCode).toBe(0);
      expect(updatedRun?.endTime).toBeDefined();
      // Should no longer be in progress
      expect(runService.getInProgressRuns()).not.toContain(run.id);

      // Check that the output file contains the expected result
      const fs = require('fs').promises;

      // eslint-disable-next-line no-console
      console.log("???", updatedRun)
      if (!updatedRun) throw new Error('Run not found after execution');
      const stdoutContent = await fs.readFile(updatedRun.stdoutPath, 'utf-8');
      // eslint-disable-next-line no-console
      console.log("STDOUT CONTENT:", stdoutContent);
      expect(stdoutContent).toContain('VORTEX_RESULT_START');
      expect(stdoutContent).toContain('test_dataset');
      // Check that the stderr file is empty (or does not exist)
      let stderrContent = '';
      try {
        stderrContent = await fs.readFile(updatedRun.stderrPath, 'utf-8');
      } catch (e) {
        // eslint-disable-next-line no-console
        console.log("Error reading stderr:", e);
        if (e.code !== 'ENOENT') throw e;
        stderrContent = '';
      }
      expect(stderrContent).toBe('');
    });

    it('should handle real-time output events', async () => {
      const mockProcess = createMockProcess();
      mockSpawn.mockReturnValue(mockProcess);

      const run = await runService.executeScript(
        mockTask,
        [],
        'print("test")',
        mockEmitCallback
      );

      // Wait for the async execution to start
      await new Promise(resolve => setTimeout(resolve, 50));

      // Verify spawn was called
      expect(mockSpawn).toHaveBeenCalled();

      // Simulate real-time output events
      mockProcess.stdout.emit('data', 'VORTEX_OUTPUT:User output message\n');
      mockProcess.stdout.emit('data', 'VORTEX_STATUS:Processing data\n');
      mockProcess.stderr.emit('data', 'Warning: Something to note\n');

      // Wait for events to be processed
      await new Promise(resolve => setTimeout(resolve, 10));

      // Check that events were emitted
      expect(mockEmitCallback).toHaveBeenCalledWith('output', {
        output: 'User output message',
      });
      expect(mockEmitCallback).toHaveBeenCalledWith('output', {
        output: '[STATUS] Processing data',
      });
      expect(mockEmitCallback).toHaveBeenCalledWith('output', {
        output: '[ERROR] Warning: Something to note\n',
      });

      // Complete the process
      await simulateProcessCompletion(mockProcess, 0, '{"success": true}');

      // Verify run completed
      const updatedRun = await runService.findById(run.id);
      expect(updatedRun?.status).toBe('completed');
    });

    it('should handle cancellation', async () => {
      const mockProcess = createMockProcess();
      mockSpawn.mockReturnValue(mockProcess);

      const run = await runService.executeScript(
        mockTask,
        [],
        'print("test")',
        mockEmitCallback
      );

      // Wait for the async execution to start
      await new Promise(resolve => setTimeout(resolve, 50));

      // Verify spawn was called
      expect(mockSpawn).toHaveBeenCalled();

      // Cancel the run
      const cancelled = await runService.cancelRun(run.id);
      expect(cancelled).toBe(true);

      // Check that process was killed
      expect(mockProcess.kill).toHaveBeenCalledWith('SIGTERM');

      // Check that run was cancelled
      const updatedRun = await runService.findById(run.id);
      expect(updatedRun?.status).toBe('cancelled');
      expect(updatedRun?.errorMessage).toBe('Execution cancelled by user');

      // Should no longer be in progress
      expect(runService.getInProgressRuns()).not.toContain(run.id);
    });
  });

  describe('cancellation methods', () => {
    let mockTask: Task;
    let mockEmitCallback: jest.MockedFunction<(type: string, data: any) => Promise<void>>;
    let mockProcesses: any[];

    beforeEach(() => {
      mockTask = {
        id: 1,
        name: 'Test Task',
        description: 'Test task description',
        script: 'print("Hello World")',
        status: 'draft',
      } as Task;

      mockEmitCallback = jest.fn().mockResolvedValue(undefined);
      mockProcesses = []

      // Custom mockSpawn logic for cancellation tests
      mockSpawn.mockReset();
      mockSpawn.mockImplementation((...args: any[]) => {
        // Find the options argument (last argument)
        
        const proc = createMockProcess();
        mockProcesses.push(proc);
        
        return proc;
      });
    });

    it('should cancel all running executions', async () => {

      // Use a global variable to pass the next mock process to mockSpawn
     
      const run1 = await runService.executeScript(mockTask, [], 'print("test1")', mockEmitCallback);
      const mockTask2 = { ...mockTask, id: 2 } as Task;
      const run2 = await runService.executeScript(mockTask2, [], 'print("test2")', mockEmitCallback);

      await new Promise(resolve => setTimeout(resolve, 10));

      const [mockProcess1, mockProcess2] = mockProcesses;

      expect(runService.getInProgressRuns()).toHaveLength(2);


      // Cancel all runs (should trigger abort event and kill on both processes)
      const cancelledCount = await runService.cancelAllRuns();
      expect(cancelledCount).toBe(2);

      // Wait for event loop to process aborts
      await new Promise(resolve => setTimeout(resolve, 10));

      // Check that both processes were killed
      expect(mockProcess1.kill).toHaveBeenCalledWith('SIGTERM');
      expect(mockProcess2.kill).toHaveBeenCalledWith('SIGTERM');

      // Should have no in-progress runs
      expect(runService.getInProgressRuns()).toHaveLength(0);

      // Check that runs were cancelled
      const updatedRun1 = await runService.findById(run1.id);
      const updatedRun2 = await runService.findById(run2.id);
      expect(updatedRun1?.status).toBe('cancelled');
      expect(updatedRun2?.status).toBe('cancelled');
    });

    it('should return false when trying to cancel non-existent run', async () => {
      const cancelled = await runService.cancelRun(999);
      expect(cancelled).toBe(false);
    });
  });
});
