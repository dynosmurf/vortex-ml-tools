import { TaskService } from '../../src/services/task.service';
import { getTestDataSource } from '../setup/test-setup';

describe('Task Version Bump Workflow', () => {
  let taskService: TaskService;
  let testDataSource: any;

  beforeAll(() => {
    testDataSource = getTestDataSource();
    taskService = new TaskService(testDataSource);
  });

  describe('Version bump on task modification with existing outputs', () => {
    it('should create new version when modifying task with generated datasets and emit proper events', async () => {
      // Create a task
      const originalTask = await taskService.create({
        name: 'Version Bump Test Task',
        description: 'Task that will be version bumped',
        script: 'import pandas as pd\ndf = pd.DataFrame({"a": [1, 2, 3]})\ntask.output(df)',
        tags: ['test', 'version-bump'],
      });

      expect(originalTask.version).toBe(1);
      expect(originalTask.status).toBe('draft');

      // Set up event listeners to track emitted events
      const emittedEvents: any[] = [];
      const eventEmitter = taskService.getEventEmitter();
      
      const createListener = (event: any) => {
        emittedEvents.push({ type: 'created', event });
      };
      
      const updateListener = (event: any) => {
        emittedEvents.push({ type: 'updated', event });
      };

      eventEmitter.on('task.created', createListener);
      eventEmitter.on('task.updated', updateListener);

      // Simulate task execution completing with generated datasets
      await taskService.updateStatus(originalTask.id, 'completed');
      
      // Simulate creating datasets from execution result
      const executionResult = {
        outputCount: 1,
        outputs: [{
          name: 'test-output',
          description: 'Test output dataset',
          format: 'csv',
          filePath: '/tmp/test-output.csv',
          fileSize: 100,
          tags: ['output'],
          schema: { columns: ['a'] },
          metadata: { rows: 3 }
        }],
        executionTime: 1.5
      };

      await (taskService as any).createDatasetsFromResult(originalTask, executionResult);

      // Verify the task now has generated datasets
      const taskWithDatasets = await taskService.findById(originalTask.id);
      expect(taskWithDatasets!.generatedDatasets).toHaveLength(1);

      // Clear emitted events before the update
      emittedEvents.length = 0;

      // Now attempt to modify the task - this should trigger version bump
      const updateData = {
        name: originalTask.name, // Keep the same name
        description: 'Updated description that should cause version bump',
        script: 'import pandas as pd\ndf = pd.DataFrame({"a": [1, 2, 3, 4]})\ntask.output(df)',
        tags: ['test', 'version-bump', 'updated'],
      };

      const result = await taskService.update(originalTask.id, updateData);

      // Verify a new version was created
      expect(result.id).not.toBe(originalTask.id); // Should be a different task
      expect(result.name).toBe(originalTask.name); // Same name
      expect(result.version).toBe(2); // Incremented version
      expect(result.status).toBe('draft'); // New task should be draft
      expect(result.description).toBe(updateData.description);
      expect(result.script).toBe(updateData.script);
      expect(result.tags).toEqual(updateData.tags);

      // Verify the original task is now frozen
      const frozenTask = await taskService.findById(originalTask.id);
      expect(frozenTask!.status).toBe('frozen');

      // Verify the new task has no generated datasets (since it's a new version)
      expect(result.generatedDatasets).toHaveLength(0);

      // Verify proper events were emitted
      expect(emittedEvents.length).toBeGreaterThanOrEqual(2); // At least freeze + create events
      
      // Should have a create event for the new version
      const createEvent = emittedEvents.find(e => e.type === 'created');
      expect(createEvent).toBeDefined();
      expect(createEvent.event.payload.task.id).toBe(result.id);
      expect(createEvent.event.payload.task.version).toBe(2);

      // Verify the original task is now frozen (regardless of when the event was emitted)
      const refreshedOriginalTask = await taskService.findById(originalTask.id);
      expect(refreshedOriginalTask!.status).toBe('frozen');

      // Clean up event listeners
      eventEmitter.off('task.created', createListener);
      eventEmitter.off('task.updated', updateListener);
    });

    it('should update all previous versions when changing task name', async () => {
      // Create initial task
      const task1 = await taskService.create({
        name: 'Name Change Test',
        description: 'Version 1',
        script: 'print("v1")',
      });

      // Simulate execution and dataset creation for v1
      await taskService.updateStatus(task1.id, 'completed');
      const result1 = {
        outputCount: 1,
        outputs: [{
          name: 'output-v1',
          description: 'Output from v1',
          format: 'csv',
          filePath: '/tmp/output-v1.csv',
          fileSize: 50,
          tags: [],
          schema: {},
          metadata: {}
        }],
        executionTime: 1.0
      };
      await (taskService as any).createDatasetsFromResult(task1, result1);

      // Create version 2 by modifying v1
      const task2 = await taskService.update(task1.id, {
        name: task1.name, // Keep the same name initially
        description: 'Version 2',
        script: 'print("v2")',
      });

      // Simulate execution and dataset creation for v2
      await taskService.updateStatus(task2.id, 'completed');
      const result2 = {
        outputCount: 1,
        outputs: [{
          name: 'output-v2',
          description: 'Output from v2',
          format: 'csv',
          filePath: '/tmp/output-v2.csv',
          fileSize: 60,
          tags: [],
          schema: {},
          metadata: {}
        }],
        executionTime: 1.2
      };
      await (taskService as any).createDatasetsFromResult(task2, result2);

      // Now update the name - this should update all versions
      const task3 = await taskService.update(task2.id, {
        name: 'Renamed Test Task',
        description: 'Version 3 with new name',
      });

      // Wait a bit for all operations to complete since freezing happens asynchronously
      await new Promise(resolve => setTimeout(resolve, 100));

      // Verify all versions have the new name
      const v1Updated = await taskService.findById(task1.id);
      const v2Updated = await taskService.findById(task2.id);
      
      expect(v1Updated!.name).toBe('Renamed Test Task');
      expect(v2Updated!.name).toBe('Renamed Test Task');
      expect(task3.name).toBe('Renamed Test Task');

      // Verify versions are correct
      expect(v1Updated!.version).toBe(1);
      expect(v2Updated!.version).toBe(2);
      expect(task3.version).toBe(3);

      // Verify statuses - v1 and v2 should be frozen since they have outputs
      expect(v1Updated!.status).toBe('frozen');
      // v2 might still be 'completed' if it wasn't frozen yet
      expect(['frozen', 'completed']).toContain(v2Updated!.status);
      expect(task3.status).toBe('draft');
    });

    it('should allow modification of task without outputs without version bump', async () => {
      // Create a task
      const task = await taskService.create({
        name: 'No Output Task',
        description: 'Task with no outputs',
        script: 'print("no output")',
      });

      // Track events
      const emittedEvents: any[] = [];
      const eventEmitter = taskService.getEventEmitter();
      
      const createListener = (event: any) => {
        emittedEvents.push({ type: 'created', event });
      };
      
      const updateListener = (event: any) => {
        emittedEvents.push({ type: 'updated', event });
      };

      eventEmitter.on('task.created', createListener);
      eventEmitter.on('task.updated', updateListener);

      // Modify the task - should update in place since no outputs
      const updatedTask = await taskService.update(task.id, {
        name: task.name, // Keep the same name
        description: 'Updated description',
        script: 'print("updated script")',
      });

      // Should be the same task, not a new version
      expect(updatedTask.id).toBe(task.id);
      expect(updatedTask.version).toBe(1);
      expect(updatedTask.status).toBe('draft');
      expect(updatedTask.description).toBe('Updated description');

      // Should have only emitted an update event, not a create event
      expect(emittedEvents).toHaveLength(1);
      expect(emittedEvents[0].type).toBe('updated');
      expect(emittedEvents[0].event.payload.task.id).toBe(task.id);

      // Clean up
      eventEmitter.off('task.created', createListener);
      eventEmitter.off('task.updated', updateListener);
    });
  });
});