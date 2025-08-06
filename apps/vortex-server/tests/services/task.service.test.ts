import { TaskService } from '../../src/services/task.service';
import { getTestDataSource } from '../setup/test-setup';
import { Task } from '../../src/entities/task.entity';

describe('TaskService Integration Tests', () => {
  let taskService: TaskService;
  let testDataSource: any;

  beforeAll(() => {
    testDataSource = getTestDataSource();
    taskService = new TaskService(testDataSource);
  });

  describe('create', () => {
    it('should create a new task with minimal data', async () => {
      const taskData = {
        name: 'Test Task',
        description: 'A test task for integration testing',
        script: 'print("Hello, World!")',
      };

      const createdTask = await taskService.create(taskData);

      expect(createdTask).toBeDefined();
      expect(createdTask.id).toBeDefined();
      expect(createdTask.name).toBe(taskData.name);
      expect(createdTask.description).toBe(taskData.description);
      expect(createdTask.script).toBe(taskData.script);
      expect(createdTask.status).toBe('draft');
      expect(createdTask.version).toBe(1);
      expect(createdTask.tags).toEqual([]);
      expect(createdTask.inputDatasets).toEqual([]);
      expect(createdTask.rerunAutomatically).toBe(false);
    });

    it('should create a task with full data including tags and settings', async () => {
      const taskData = {
        name: 'Complex Test Task',
        description: 'A more complex test task',
        script: 'import pandas as pd\nprint("Processing data...")',
        tags: ['test', 'pandas', 'data-processing'],
        rerunAutomatically: true,
      };

      const createdTask = await taskService.create(taskData);

      expect(createdTask.name).toBe(taskData.name);
      expect(createdTask.tags).toEqual(taskData.tags);
      expect(createdTask.rerunAutomatically).toBe(true);
    });

    it('should throw error when creating task with empty name', async () => {
      const taskData = {
        name: '',
        description: 'Invalid task',
        script: 'print("test")',
      };

      await expect(taskService.create(taskData)).rejects.toThrow('Task name is required');
    });

    it('should throw error when referencing non-existent input dataset', async () => {
      const taskData = {
        name: 'Task with Invalid Input',
        description: 'Task referencing non-existent dataset',
        script: 'print("test")',
        inputDatasets: [{ datasetId: 999, datasetName: 'non-existent' }],
      };

      await expect(taskService.create(taskData)).rejects.toThrow('Input dataset with id 999 not found');
    });
  });

  describe('findById', () => {
    it('should find task by id', async () => {
      const taskData = {
        name: 'Findable Task',
        description: 'Task to be found',
        script: 'print("Found me!")',
      };

      const createdTask = await taskService.create(taskData);
      const foundTask = await taskService.findById(createdTask.id);

      expect(foundTask).toBeDefined();
      expect(foundTask!.id).toBe(createdTask.id);
      expect(foundTask!.name).toBe(taskData.name);
      expect(foundTask!.generatedDatasets).toEqual([]);
    });

    it('should return null for non-existent task', async () => {
      const foundTask = await taskService.findById(999);
      expect(foundTask).toBeNull();
    });
  });

  describe('listAll', () => {
    it('should return empty array when no tasks exist', async () => {
      const tasks = await taskService.listAll();
      expect(tasks).toEqual([]);
    });

    it('should return all tasks ordered by creation date', async () => {
      // Create multiple tasks - now with millisecond precision timestamps
      const task1 = await taskService.create({
        name: 'First Task',
        description: 'First task created',
        script: 'print("first")',
      });

      const task2 = await taskService.create({
        name: 'Second Task',
        description: 'Second task created',
        script: 'print("second")',
      });

      const tasks = await taskService.listAll();

      expect(tasks).toHaveLength(2);
      // Should be ordered by createdAt DESC (newest first)
      // With millisecond precision, we should get reliable ordering

      console.log('Tasks:', tasks);

      // With millisecond precision, task2 should always be newer than task1
      expect(tasks[0].id).toBe(task2.id);
      expect(tasks[1].id).toBe(task1.id);
    });
  });

  describe('listLatest', () => {
    it('should return latest version of each task by name', async () => {
      // Create initial task
      await taskService.create({
        name: 'Versioned Task',
        description: 'Version 1',
        script: 'print("v1")',
      });

      // Create another task with different name
      await taskService.create({
        name: 'Another Task',
        description: 'Different task',
        script: 'print("different")',
      });

      const latestTasks = await taskService.listLatest();

      expect(latestTasks).toHaveLength(2);
      expect(latestTasks.map(t => t.name)).toContain('Versioned Task');
      expect(latestTasks.map(t => t.name)).toContain('Another Task');
    });
  });

  describe('update', () => {
    it('should update task name and description', async () => {
      const originalTask = await taskService.create({
        name: 'Original Name',
        description: 'Original description',
        script: 'print("original")',
      });

      const updateData = {
        name: 'Updated Name',
        description: 'Updated description',
      };

      const updatedTask = await taskService.update(originalTask.id, updateData);

      expect(updatedTask.name).toBe(updateData.name);
      expect(updatedTask.description).toBe(updateData.description);
      expect(updatedTask.script).toBe('print("original")'); // Should remain unchanged
    });

    it('should update script and tags', async () => {
      const originalTask = await taskService.create({
        name: 'Script Update Task',
        description: 'Task to update script',
        script: 'print("old script")',
        tags: ['old-tag'],
      });

      const updateData = {
        script: 'print("new script")',
        tags: ['new-tag', 'updated'],
      };

      const updatedTask = await taskService.update(originalTask.id, updateData);

      expect(updatedTask.script).toBe(updateData.script);
      expect(updatedTask.tags).toEqual(updateData.tags);
    });

    it('should throw error when updating non-existent task', async () => {
      const updateData = { name: 'Updated Name' };
      
      await expect(taskService.update(999, updateData)).rejects.toThrow('Task not found');
    });
  });

  describe('delete', () => {
    it('should delete a task', async () => {
      const task = await taskService.create({
        name: 'Task to Delete',
        description: 'This task will be deleted',
        script: 'print("delete me")',
      });

      await taskService.delete(task.id);

      const deletedTask = await taskService.findById(task.id);
      expect(deletedTask).toBeNull();
    });

    it('should throw error when deleting non-existent task', async () => {
      await expect(taskService.delete(999)).rejects.toThrow('Task not found');
    });
  });

  describe('freezeTasksWithDependencies', () => {
    it('should freeze completed tasks when their datasets are used as dependencies', async () => {
      // This test will require creating datasets and testing the freeze functionality
      // For now, we'll create a basic test structure
      const inputDatasets = [{ datasetId: 1, version: 1 }];
      
      // This should not throw an error even with non-existent datasets
      await expect(taskService.freezeTasksWithDependencies(inputDatasets)).resolves.toBeUndefined();
    });

    it('should handle empty input datasets gracefully', async () => {
      await expect(taskService.freezeTasksWithDependencies([])).resolves.toBeUndefined();
    });
  });

  describe('createNewVersion', () => {
    it('should create new version from frozen task', async () => {
      const originalTask = await taskService.create({
        name: 'Versionable Task',
        description: 'Task that will have versions',
        script: 'print("original")',
      });

      // Manually set task to frozen status for testing
      const taskRepository = testDataSource.getRepository(Task);
      await taskRepository.update(originalTask.id, { status: 'frozen' });
      const frozenTask = await taskService.findById(originalTask.id);

      const newVersion = await taskService.createNewVersion(frozenTask!, {});

      expect(newVersion.name).toBe(originalTask.name);
      expect(newVersion.version).toBe(originalTask.version + 1);
      expect(newVersion.status).toBe('draft');
      expect(newVersion.frozenFromTaskId).toBe(originalTask.id);
    });
  });

  // Note: The execute() method is complex and involves Python script execution
  // We'll add more comprehensive tests for it in future iterations
  describe('execute', () => {
    it('should throw error when executing non-existent task', async () => {
      await expect(taskService.execute(999)).rejects.toThrow('Task not found');
    });

    it('should throw error when task is already executing', async () => {
      const task = await taskService.create({
        name: 'Executing Task',
        description: 'Task in executing status',
        script: 'print("executing")',
      });

      // Manually set task to executing status
      const taskRepository = testDataSource.getRepository(Task);
      await taskRepository.update(task.id, { status: 'executing' });

      await expect(taskService.execute(task.id)).rejects.toThrow('Task is already being executed');
    });
  });

  describe('buildCompleteScript', () => {
    it('should wrap user script with proper header and footer', async () => {
      const taskData = {
        name: 'Script Test Task',
        description: 'Task to test script building',
        script: 'print("test")',
      };

      const createdTask = await taskService.create(taskData);
      
      // Import and use the buildCompleteTaskScript function
      const { buildCompleteTaskScript } = require('../../src/services/task.templates');
      const completeScript = buildCompleteTaskScript(createdTask, [], '/tmp/test-data', '/tmp/datasets');

      // Verify script contains expected components
      expect(completeScript).toContain('import sys');
      expect(completeScript).toContain('from vortex_utils import');
      expect(completeScript).toContain('print("test")');
      expect(completeScript).toContain('output_task_result(task,');
      expect(completeScript).toContain('handle_script_error(e)');
      
      // Verify the user script is properly indented (inside try block)
      expect(completeScript).toContain('    print("test")');
      
      console.log('=== COMPLETE SCRIPT ===');
      console.log(completeScript);
      console.log('=== END SCRIPT ===');
    });

    it('should handle multi-line user scripts correctly', async () => {
      const taskData = {
        name: 'Multi-line Test Task',
        description: 'Task with multi-line script',
        script: `print("line 1")
print("line 2")
# comment
x = 5
print(f"result: {x}")`,
      };

      const createdTask = await taskService.create(taskData);
      
      // Import and use the buildCompleteTaskScript function
      const { buildCompleteTaskScript } = require('../../src/services/task.templates');
      const completeScript = buildCompleteTaskScript(createdTask, [], '/tmp/test-data', '/tmp/datasets');

      // Verify all lines are properly indented
      expect(completeScript).toContain('    print("line 1")');
      expect(completeScript).toContain('    print("line 2")');
      expect(completeScript).toContain('    # comment');
      expect(completeScript).toContain('    x = 5');
      expect(completeScript).toContain('    print(f"result: {x}")');
    });
  });
});
