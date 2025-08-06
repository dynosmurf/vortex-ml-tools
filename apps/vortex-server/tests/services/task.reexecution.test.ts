import { TaskService } from '../../src/services/task.service';
import { DatasetService } from '../../src/services/dataset.service';
import { getTestDataSource } from '../setup/test-setup';
import { Dataset } from '../../src/entities/dataset.entity';

describe('Task Re-execution Workflows', () => {
  let taskService: TaskService;
  let datasetService: DatasetService;
  let testDataSource: any;

  beforeAll(() => {
    testDataSource = getTestDataSource();
    taskService = new TaskService(testDataSource);
    datasetService = new DatasetService(testDataSource);
  });

  describe('Scenario 1: Re-run task without changes, identical output', () => {
    it('should not create new dataset when output is identical', async () => {
      // Create a task
      const task = await taskService.create({
        name: 'Identical Output Task',
        description: 'Task that produces identical output',
        script: 'import json\ndata = {"value": 42, "message": "constant"}\nwith open("output.json", "w") as f:\n    json.dump(data, f)',
      });

      // Mock the first execution result
      const firstExecutionResult = {
        outputCount: 1,
        outputs: [{
          name: 'output',
          description: 'Test output',
          format: 'json',
          filePath: '/tmp/output.json',
          fileSize: 100,
          tags: ['test'],
          schema: { type: 'object', properties: { value: { type: 'number' }, message: { type: 'string' } } },
          metadata: {}
        }],
        executionTime: 1.5
      };

      // Set task to completed and create first dataset
      await taskService.updateStatus(task.id, 'completed');
      const firstDatasets = await (taskService as any).createDatasetsFromResult(task, firstExecutionResult);

      expect(firstDatasets).toHaveLength(1);
      expect(firstDatasets[0].version).toBe(1);

      // Now simulate re-execution with identical result
      const reexecutionResult = {
        outputCount: 1,
        outputs: [{
          name: 'output',
          description: 'Test output',
          format: 'json',
          filePath: '/tmp/output.json',
          fileSize: 100,
          tags: ['test'],
          schema: { type: 'object', properties: { value: { type: 'number' }, message: { type: 'string' } } },
          metadata: {}
        }],
        executionTime: 1.6
      };

      // Execute again
      const reexecutionDatasets = await (taskService as any).createDatasetsFromResult(task, reexecutionResult);

      // Should return existing datasets, not create new ones
      expect(reexecutionDatasets).toHaveLength(1);
      expect(reexecutionDatasets[0].id).toBe(firstDatasets[0].id);
      expect(reexecutionDatasets[0].version).toBe(1);

      // Verify total dataset count hasn't increased
      const allDatasets = await datasetService.findByTaskId(task.id);
      expect(allDatasets).toHaveLength(1);
    });

    it('should handle multiple identical outputs correctly', async () => {
      const task = await taskService.create({
        name: 'Multiple Identical Outputs Task',
        description: 'Task with multiple identical outputs',
        script: 'print("Multiple outputs")',
      });

      const firstResult = {
        outputCount: 2,
        outputs: [
          {
            name: 'output1',
            description: 'First output',
            format: 'csv',
            filePath: '/tmp/output1.csv',
            fileSize: 200,
            tags: ['csv', 'data'],
            schema: { columns: ['A', 'B'] },
            metadata: { rows: 10 }
          },
          {
            name: 'output2',
            description: 'Second output',
            format: 'json',
            filePath: '/tmp/output2.json',
            fileSize: 150,
            tags: ['json', 'metadata'],
            schema: { type: 'object' },
            metadata: { source: 'processed' }
          }
        ],
        executionTime: 2.0
      };

      await taskService.updateStatus(task.id, 'completed');
      const firstDatasets = await (taskService as any).createDatasetsFromResult(task, firstResult);
      expect(firstDatasets).toHaveLength(2);

      // Re-execute with identical outputs
      const reexecutionDatasets = await (taskService as any).createDatasetsFromResult(task, firstResult);

      // Should return same datasets
      expect(reexecutionDatasets).toHaveLength(2);
      expect(reexecutionDatasets[0].id).toBe(firstDatasets[0].id);
      expect(reexecutionDatasets[1].id).toBe(firstDatasets[1].id);

      // Total dataset count should remain 2
      const allDatasets = await datasetService.findByTaskId(task.id);
      expect(allDatasets).toHaveLength(2);
    });
  });

  describe('Scenario 2: Re-run task without changes, unique output', () => {
    it('should create new dataset version when output is unique', async () => {
      const task = await taskService.create({
        name: 'Unique Output Task',
        description: 'Task that produces unique output each time',
        script: 'import time\nwith open("output.txt", "w") as f:\n    f.write(f"timestamp: {time.time()}")',
      });

      // First execution
      const firstResult = {
        outputCount: 1,
        outputs: [{
          name: 'timestamped_output',
          description: 'Output with timestamp',
          format: 'txt',
          filePath: '/tmp/output1.txt',
          fileSize: 50,
          tags: ['timestamp'],
          schema: null,
          metadata: { timestamp: '2024-01-01T10:00:00Z' }
        }],
        executionTime: 1.0
      };

      await taskService.updateStatus(task.id, 'completed');
      const firstDatasets = await (taskService as any).createDatasetsFromResult(task, firstResult);
      expect(firstDatasets).toHaveLength(1);
      expect(firstDatasets[0].version).toBe(1);

      // Second execution with different content
      const secondResult = {
        outputCount: 1,
        outputs: [{
          name: 'timestamped_output',
          description: 'Output with timestamp',
          format: 'txt',
          filePath: '/tmp/output2.txt',
          fileSize: 52, // Different file size
          tags: ['timestamp'],
          schema: null,
          metadata: { timestamp: '2024-01-01T11:00:00Z' } // Different timestamp
        }],
        executionTime: 1.1
      };

      const secondDatasets = await (taskService as any).createDatasetsFromResult(task, secondResult);

      // Should create new version
      expect(secondDatasets).toHaveLength(1);
      expect(secondDatasets[0].version).toBe(2);
      expect(secondDatasets[0].id).not.toBe(firstDatasets[0].id);
      expect(secondDatasets[0].previousDatasetId).toBe(firstDatasets[0].id);

      // Total datasets should be 2
      const allDatasets = await datasetService.findByTaskId(task.id);
      expect(allDatasets).toHaveLength(2);
    });

    it('should increment version correctly for schema changes', async () => {
      const task = await taskService.create({
        name: 'Schema Change Task',
        description: 'Task with evolving schema',
        script: 'print("Schema changes")',
      });

      // First execution with basic schema
      const firstResult = {
        outputCount: 1,
        outputs: [{
          name: 'data_output',
          description: 'Dataset with schema',
          format: 'csv',
          filePath: '/tmp/data_v1.csv',
          fileSize: 100,
          tags: ['data'],
          schema: { columns: ['id', 'name'] },
          metadata: {}
        }],
        executionTime: 1.0
      };

      await taskService.updateStatus(task.id, 'completed');
      const firstDatasets = await (taskService as any).createDatasetsFromResult(task, firstResult);

      // Second execution with expanded schema
      const secondResult = {
        outputCount: 1,
        outputs: [{
          name: 'data_output',
          description: 'Dataset with schema',
          format: 'csv',
          filePath: '/tmp/data_v2.csv',
          fileSize: 100,
          tags: ['data'],
          schema: { columns: ['id', 'name', 'email'] }, // Added column
          metadata: {}
        }],
        executionTime: 1.0
      };

      const secondDatasets = await (taskService as any).createDatasetsFromResult(task, secondResult);

      expect(secondDatasets[0].version).toBe(2);
      expect(secondDatasets[0].previousDatasetId).toBe(firstDatasets[0].id);
    });
  });

  describe('Scenario 3: Re-run task with changes', () => {
    it('should create new task version when modifying frozen task', async () => {
      // Create and execute a task
      const originalTask = await taskService.create({
        name: 'Modifiable Task',
        description: 'Task that will be modified',
        script: 'print("Original script")',
      });

      // Simulate successful execution and dataset creation
      const executionResult = {
        outputCount: 1,
        outputs: [{
          name: 'original_output',
          description: 'Original output',
          format: 'txt',
          filePath: '/tmp/original.txt',
          fileSize: 50,
          tags: ['original'],
          schema: null,
          metadata: {}
        }],
        executionTime: 1.0
      };

      await taskService.updateStatus(originalTask.id, 'completed');
      await (taskService as any).createDatasetsFromResult(originalTask, executionResult);

      // Freeze the task (this happens when dataset is used as dependency)
      await taskService.updateStatus(originalTask.id, 'frozen');

      // Now try to modify the frozen task
      const modifiedTask = await taskService.update(originalTask.id, {
        script: 'print("Modified script")',
        description: 'Task that has been modified'
      });

      // Should have created a new version
      expect(modifiedTask.version).toBe(2);
      expect(modifiedTask.status).toBe('draft');
      expect(modifiedTask.frozenFromTaskId).toBe(originalTask.id);
      expect(modifiedTask.script).toBe('print("Modified script")');

      // Original task should still exist and be frozen
      const originalTaskAfterUpdate = await taskService.findById(originalTask.id);
      expect(originalTaskAfterUpdate!.status).toBe('frozen');
      expect(originalTaskAfterUpdate!.script).toBe('print("Original script")');
    });

    it('should compare outputs when modified task is executed', async () => {
      // Create original task
      const originalTask = await taskService.create({
        name: 'Task For Modification',
        description: 'Original task',
        script: 'import json\ndata = {"version": 1}\nwith open("output.json", "w") as f:\n    json.dump(data, f)',
      });

      // Execute original task
      const originalResult = {
        outputCount: 1,
        outputs: [{
          name: 'versioned_output',
          description: 'Versioned output',
          format: 'json',
          filePath: '/tmp/v1_output.json',
          fileSize: 50,
          tags: ['versioned'],
          schema: { type: 'object', properties: { version: { type: 'number' } } },
          metadata: { version: 1 }
        }],
        executionTime: 1.0
      };

      await taskService.updateStatus(originalTask.id, 'completed');
      const originalDatasets = await (taskService as any).createDatasetsFromResult(originalTask, originalResult);

      // Freeze task
      await taskService.updateStatus(originalTask.id, 'frozen');

      // Create modified version
      const modifiedTask = await taskService.update(originalTask.id, {
        script: 'import json\ndata = {"version": 2}\nwith open("output.json", "w") as f:\n    json.dump(data, f)',
      });

      // Execute modified task with different output
      const modifiedResult = {
        outputCount: 1,
        outputs: [{
          name: 'versioned_output',
          description: 'Versioned output',
          format: 'json',
          filePath: '/tmp/v2_output.json',
          fileSize: 50,
          tags: ['versioned'],
          schema: { type: 'object', properties: { version: { type: 'number' } } },
          metadata: { version: 2 } // Different metadata
        }],
        executionTime: 1.1
      };

      await taskService.updateStatus(modifiedTask.id, 'completed');
      const modifiedDatasets = await (taskService as any).createDatasetsFromResult(modifiedTask, modifiedResult);

      // Should create new dataset (different from original)
      expect(modifiedDatasets).toHaveLength(1);
      expect(modifiedDatasets[0].sourceTaskId).toBe(modifiedTask.id);
      expect(modifiedDatasets[0].version).toBe(1); // First version for this task
      expect(modifiedDatasets[0].id).not.toBe(originalDatasets[0].id);

      // Original dataset should still exist
      const originalDatasetCheck = await datasetService.findById(originalDatasets[0].id);
      expect(originalDatasetCheck).toBeTruthy();
    });

    it('should prevent duplicate datasets even across task versions', async () => {
      // Create original task
      const originalTask = await taskService.create({
        name: 'Duplicate Prevention Task',
        description: 'Task to test duplicate prevention',
        script: 'print("Same output")',
      });

      // Execute with specific output
      const sharedResult = {
        outputCount: 1,
        outputs: [{
          name: 'shared_output',
          description: 'Output that might be duplicated',
          format: 'txt',
          filePath: '/tmp/shared.txt',
          fileSize: 100,
          tags: ['shared'],
          schema: null,
          metadata: { content: 'identical' }
        }],
        executionTime: 1.0
      };

      await taskService.updateStatus(originalTask.id, 'completed');
      const originalDatasets = await (taskService as any).createDatasetsFromResult(originalTask, sharedResult);

      // Freeze and create new version
      await taskService.updateStatus(originalTask.id, 'frozen');
      const modifiedTask = await taskService.update(originalTask.id, {
        description: 'Modified description but same output',
      });

      // Execute modified task with identical output
      await taskService.updateStatus(modifiedTask.id, 'completed');
      const modifiedDatasets = await (taskService as any).createDatasetsFromResult(modifiedTask, sharedResult);

      // Should create new dataset (since it's a different task, even though output is same)
      expect(modifiedDatasets).toHaveLength(1);
      expect(modifiedDatasets[0].sourceTaskId).toBe(modifiedTask.id);
      expect(modifiedDatasets[0].version).toBe(1);
      expect(modifiedDatasets[0].id).not.toBe(originalDatasets[0].id);
    });
  });

  describe('Task freezing behavior', () => {
    it('should freeze task when its dataset is used as dependency', async () => {
      // Create a data producer task
      const producerTask = await taskService.create({
        name: 'Data Producer',
        description: 'Produces data for other tasks',
        script: 'print("Producing data")',
      });

      // Execute and create dataset
      const producerResult = {
        outputCount: 1,
        outputs: [{
          name: 'producer_output',
          description: 'Data for consumption',
          format: 'csv',
          filePath: '/tmp/producer.csv',
          fileSize: 200,
          tags: ['producer'],
          schema: { columns: ['id', 'value'] },
          metadata: {}
        }],
        executionTime: 1.0
      };

      await taskService.updateStatus(producerTask.id, 'completed');
      const producerDatasets = await (taskService as any).createDatasetsFromResult(producerTask, producerResult);

      // Create a consumer task that uses the producer's dataset
      await taskService.create({
        name: 'Data Consumer',
        description: 'Consumes data from producer',
        script: 'print("Consuming data")',
        inputDatasets: [{
          datasetId: producerDatasets[0].id,
          datasetName: 'producer_output'
        }]
      });

      // Producer task should now be frozen
      const frozenProducerTask = await taskService.findById(producerTask.id);
      expect(frozenProducerTask!.status).toBe('frozen');
    });

    it('should not allow modification of frozen task with dependencies', async () => {
      // This test verifies that frozen tasks create new versions when modified
      const task = await taskService.create({
        name: 'Task With Dependencies',
        description: 'Task that will have dependencies',
        script: 'print("Original")',
      });

      // Execute and freeze
      await taskService.updateStatus(task.id, 'completed');
      await taskService.updateStatus(task.id, 'frozen');

      // Attempt to modify - should create new version
      const newVersion = await taskService.update(task.id, {
        script: 'print("Modified")',
      });

      expect(newVersion.id).not.toBe(task.id);
      expect(newVersion.version).toBe(2);
      expect(newVersion.frozenFromTaskId).toBe(task.id);
      expect(newVersion.status).toBe('draft');
    });
  });

  describe('Version incrementation', () => {
    it('should increment dataset versions correctly', async () => {
      const task = await taskService.create({
        name: 'Version Test Task',
        description: 'Task for testing version increments',
        script: 'print("Version test")',
      });

      await taskService.updateStatus(task.id, 'completed');

      // Create multiple different results to increment versions
      const results = [
        {
          outputCount: 1,
          outputs: [{
            name: 'version_test',
            description: 'Version 1',
            format: 'txt',
            filePath: '/tmp/v1.txt',
            fileSize: 100,
            tags: ['v1'],
            schema: null,
            metadata: { version: 1 }
          }],
          executionTime: 1.0
        },
        {
          outputCount: 1,
          outputs: [{
            name: 'version_test',
            description: 'Version 2',
            format: 'txt',
            filePath: '/tmp/v2.txt',
            fileSize: 101, // Different size
            tags: ['v2'],
            schema: null,
            metadata: { version: 2 }
          }],
          executionTime: 1.1
        },
        {
          outputCount: 1,
          outputs: [{
            name: 'version_test',
            description: 'Version 3',
            format: 'txt',
            filePath: '/tmp/v3.txt',
            fileSize: 102, // Different size
            tags: ['v3'],
            schema: null,
            metadata: { version: 3 }
          }],
          executionTime: 1.2
        }
      ];

      const datasets: Dataset[] = [];
      for (let i = 0; i < results.length; i++) {
        const result = await (taskService as any).createDatasetsFromResult(task, results[i]);
        datasets.push(...result);
      }

      // Check versions are incremented correctly
      expect(datasets[0].version).toBe(1);
      expect(datasets[1].version).toBe(2);
      expect(datasets[2].version).toBe(3);

      // Check previous dataset references
      expect(datasets[0].previousDatasetId).toBeNull();
      expect(datasets[1].previousDatasetId).toBe(datasets[0].id);
      expect(datasets[2].previousDatasetId).toBe(datasets[1].id);
    });
  });
});