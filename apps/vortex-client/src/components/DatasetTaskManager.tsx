import React, { useState, useEffect, useCallback, useRef } from 'react';
import { trpc } from '../api';

interface DatasetGenerationTask {
  id: number;
  name: string;
  description: string;
  script: string;
  tags: string[];
  status: 'draft' | 'executing' | 'completed' | 'error' | 'frozen';
  error?: string | null;
  executionOutput?: string | null;
  version: number;
  frozenFromTaskId?: number | null;
  generatedDatasets: Array<{
    id: number;
    name: string;
    status: 'completed' | 'error';
    createdAt: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

export const DatasetTaskManager: React.FC = () => {
  const [tasks, setTasks] = useState<DatasetGenerationTask[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [selectedTask, setSelectedTask] = useState<DatasetGenerationTask | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [script, setScript] = useState(`# Import the RawDataset class
from vortex_dataset import RawDataset
import pandas as pd
import numpy as np

# Generate your dataset here
data = pd.DataFrame({
    'column1': np.random.randn(100),
    'column2': np.random.randint(0, 10, 100),
    'column3': ['A', 'B', 'C'] * 33 + ['A']
})

# Create and return the dataset
dataset = RawDataset(
    name="my_sample_dataset",
    description="A sample dataset with random data",
    data=data,
    format="csv",
    tags=["sample", "random", "demo"]
)

return dataset`);
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [pollingInterval, setPollingInterval] = useState<NodeJS.Timeout | null>(null);
  const outputRef = useRef<HTMLDivElement>(null);

  // Load tasks list
  const loadTasks = async () => {
    try {
      const list = await trpc.datasetGenerationTaskService.list.query();
      setTasks(list);
    } catch (error) {
      console.error('Failed to load tasks:', error);
    }
  };

  // Load selected task
  const loadSelectedTask = useCallback(async (id: number) => {
    try {
      const task = await trpc.datasetGenerationTaskService.getById.query({ id });
      if (task) {
        setSelectedTask(task);
        if (!isEditing) {
          setName(task.name);
          setDescription(task.description);
          setScript(task.script);
          setTags(task.tags || []);
        }
      }
    } catch (error) {
      console.error('Failed to load task:', error);
    }
  }, [isEditing]);

  // Initial load
  useEffect(() => {
    loadTasks();
  }, []);

  // Auto-refresh for executing tasks
  useEffect(() => {
    const hasExecutingTasks = tasks.some(t => t.status === 'executing');
    
    if (hasExecutingTasks) {
      const interval = setInterval(() => {
        loadTasks();
        if (selectedTaskId) {
          loadSelectedTask(selectedTaskId);
        }
      }, 2000); // Poll every 2 seconds
      
      setPollingInterval(interval);
      
      return () => {
        clearInterval(interval);
        setPollingInterval(null);
      };
    } else {
      if (pollingInterval) {
        clearInterval(pollingInterval);
        setPollingInterval(null);
      }
    }
  }, [tasks, selectedTaskId, pollingInterval, loadSelectedTask]);

  // Auto-scroll execution output to bottom
  useEffect(() => {
    if (outputRef.current && selectedTask?.status === 'executing') {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [selectedTask?.executionOutput, selectedTask?.status]);

  // Load selected task when ID changes
  useEffect(() => {
    if (selectedTaskId) {
      loadSelectedTask(selectedTaskId);
    }
  }, [selectedTaskId, loadSelectedTask]);

  const resetForm = () => {
    setName('');
    setDescription('');
    setScript(`# Import the RawDataset class
from vortex_dataset import RawDataset
import pandas as pd
import numpy as np

# Generate your dataset here
data = pd.DataFrame({
    'column1': np.random.randn(100),
    'column2': np.random.randint(0, 10, 100),
    'column3': ['A', 'B', 'C'] * 33 + ['A']
})

# Create and return the dataset
dataset = RawDataset(
    name="my_sample_dataset",
    description="A sample dataset with random data",
    data=data,
    format="csv",
    tags=["sample", "random", "demo"]
)

return dataset`);
    setTags([]);
    setTagInput('');
    setSelectedTaskId(null);
    setSelectedTask(null);
    setIsEditing(false);
  };

  const handleAddTag = () => {
    if (tagInput.trim() && !tags.includes(tagInput.trim())) {
      setTags([...tags, tagInput.trim()]);
      setTagInput('');
      if (selectedTaskId && !isEditing) setIsEditing(true);
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
    if (selectedTaskId && !isEditing) setIsEditing(true);
  };

  const handleSave = async () => {
    if (!name.trim() || !script.trim()) return;

    setIsLoading(true);
    try {
      if (selectedTaskId && isEditing) {
        await trpc.datasetGenerationTaskService.update.mutate({
          id: selectedTaskId,
          name,
          description,
          script,
          tags,
        });
        await loadSelectedTask(selectedTaskId);
      } else {
        const newTask = await trpc.datasetGenerationTaskService.create.mutate({
          name,
          description,
          script,
          tags,
        });
        setSelectedTaskId(newTask.id);
      }
      await loadTasks();
      setIsEditing(false);
    } catch (error) {
      console.error('Failed to save task:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleExecute = async () => {
    if (!selectedTaskId) return;

    setIsLoading(true);
    try {
      // Clear previous execution output
      if (selectedTask) {
        setSelectedTask({
          ...selectedTask,
          executionOutput: null,
          status: 'executing'
        });
      }
      
      const result = await trpc.datasetGenerationTaskService.execute.mutate({ id: selectedTaskId });
      console.log('Execution result:', result);
      await loadSelectedTask(selectedTaskId);
      await loadTasks();
    } catch (error) {
      console.error('Failed to execute task:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedTaskId) return;

    if (!confirm('Are you sure you want to delete this task?')) return;

    setIsLoading(true);
    try {
      await trpc.datasetGenerationTaskService.delete.mutate({ id: selectedTaskId });
      await loadTasks();
      resetForm();
    } catch (error) {
      console.error('Failed to delete task:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateNewVersion = async () => {
    if (!selectedTaskId || !selectedTask) return;

    setIsLoading(true);
    try {
      const newTask = await trpc.datasetGenerationTaskService.createNewVersion.mutate({
        frozenTaskId: selectedTaskId,
        updates: {
          // Keep the same details by default, user can modify after creation
          name: selectedTask.name,
          description: selectedTask.description,
          script: selectedTask.script,
          tags: selectedTask.tags,
        },
      });
      
      // Switch to the new task
      setSelectedTaskId(newTask.id);
      await loadTasks();
    } catch (error) {
      console.error('Failed to create new version:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      draft: 'bg-gray-100 text-gray-800',
      executing: 'bg-yellow-100 text-yellow-800',
      completed: 'bg-green-100 text-green-800',
      error: 'bg-red-100 text-red-800',
      frozen: 'bg-blue-100 text-blue-800',
    };
    return statusConfig[status as keyof typeof statusConfig] || 'bg-gray-100 text-gray-800';
  };

  const canEdit = !selectedTask || selectedTask?.status === 'draft' || selectedTask?.status === 'error';
  const canExecute = selectedTask && (selectedTask.status === 'draft' || selectedTask.status === 'error' || selectedTask.status === 'frozen') && !isLoading;
  const canDelete = selectedTask && selectedTask.status !== 'frozen';

  return (
    <div className="flex h-full bg-gray-100">
      {/* Sidebar - Tasks List */}
      <div className="w-1/3 bg-white border-r border-gray-200 p-4 overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold">Dataset Generation Tasks</h2>
          <button
            onClick={resetForm}
            className="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 text-sm"
          >
            New Task
          </button>
        </div>

        <div className="space-y-3">
          {tasks.map(task => (
            <div
              key={task.id}
              onClick={() => setSelectedTaskId(task.id)}
              className={`p-3 border rounded cursor-pointer ${
                selectedTaskId === task.id
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="flex justify-between items-start mb-2">
                <div className="font-medium">{task.name}</div>
                <span className={`px-2 py-1 text-xs rounded ${getStatusBadge(task.status)}`}>
                  {task.status}
                </span>
              </div>
              
              <div className="text-sm text-gray-600 mb-2">
                {task.description}
              </div>
              
              {/* Version and Dataset Info */}
              <div className="flex justify-between items-center text-xs text-gray-500 mb-1">
                <div className="flex items-center space-x-2">
                  <span>v{task.version}</span>
                  {task.frozenFromTaskId && (
                    <span className="text-purple-600 font-medium">
                      ↻ derived
                    </span>
                  )}
                </div>
                {task.generatedDatasets.length > 0 && (
                  <span className="text-green-600 font-medium">{task.generatedDatasets.length} dataset(s)</span>
                )}
              </div>
              
              {/* Tags */}
              {task.tags && task.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {task.tags.slice(0, 3).map(tag => (
                    <span
                      key={tag}
                      className="px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded"
                    >
                      {tag}
                    </span>
                  ))}
                  {task.tags.length > 3 && (
                    <span className="text-xs text-gray-500">
                      +{task.tags.length - 3} more
                    </span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 p-4">
          <div className="space-y-4">
            {/* Name and Description */}
            <div className="flex space-x-4">
              <input
                type="text"
                placeholder="Task name"
                value={name}
                onChange={e => {
                  setName(e.target.value);
                  if (selectedTaskId && !isEditing) setIsEditing(true);
                }}
                disabled={!canEdit}
                className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
              />
              <input
                type="text"
                placeholder="Description"
                value={description}
                onChange={e => {
                  setDescription(e.target.value);
                  if (selectedTaskId && !isEditing) setIsEditing(true);
                }}
                disabled={!canEdit}
                className="flex-1 px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
              />
            </div>

            {/* Tags */}
            <div>
              <div className="flex space-x-2 mb-2">
                <input
                  type="text"
                  placeholder="Add tag..."
                  value={tagInput}
                  onChange={e => setTagInput(e.target.value)}
                  onKeyPress={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                  disabled={!canEdit}
                  className="px-3 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
                />
                <button
                  onClick={handleAddTag}
                  disabled={!canEdit}
                  className="px-3 py-1 text-sm bg-gray-500 text-white rounded hover:bg-gray-600 disabled:bg-gray-300"
                >
                  Add Tag
                </button>
              </div>
              
              {tags.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {tags.map(tag => (
                    <span
                      key={tag}
                      className="inline-flex items-center px-2 py-1 text-sm bg-blue-100 text-blue-800 rounded"
                    >
                      {tag}
                      {canEdit && (
                        <button
                          onClick={() => handleRemoveTag(tag)}
                          className="ml-1 text-blue-600 hover:text-blue-800"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex space-x-2">
              {canEdit && (
                <button
                  onClick={handleSave}
                  disabled={!name.trim() || !script.trim() || isLoading}
                  className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 disabled:bg-gray-300"
                >
                  {isLoading
                    ? 'Saving...'
                    : selectedTaskId && isEditing
                      ? 'Update'
                      : 'Save'}
                </button>
              )}
              
              {canExecute && (
                <button
                  onClick={handleExecute}
                  disabled={selectedTask?.status === 'executing' || isLoading}
                  className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-gray-300"
                >
                  {selectedTask?.status === 'executing'
                    ? 'Executing...'
                    : selectedTask?.status === 'frozen'
                      ? 'Re-run & Compare'
                      : 'Execute Task'}
                </button>
              )}
              
              {selectedTask?.status === 'frozen' && (
                <button
                  onClick={handleCreateNewVersion}
                  disabled={isLoading}
                  className="px-4 py-2 bg-purple-500 text-white rounded hover:bg-purple-600 disabled:bg-gray-300"
                >
                  Create New Version
                </button>
              )}
              
              {canDelete && (
                <button
                  onClick={handleDelete}
                  disabled={isLoading}
                  className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600 disabled:bg-gray-300"
                >
                  Delete
                </button>
              )}

              {selectedTask?.status === 'frozen' && (
                <div className="px-4 py-2 bg-blue-100 text-blue-800 rounded text-sm">
                  ❄️ Task is frozen after successful execution
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 flex">
          {/* Script Editor */}
          <div className="w-1/2 p-4">
            <h3 className="text-sm font-medium text-gray-700 mb-2">
              Dataset Generation Script
            </h3>
            <div className="text-xs text-gray-500 mb-2">
              Your script must return a RawDataset instance. Import it from vortex_dataset.
            </div>
            <textarea
              value={script}
              onChange={e => {
                setScript(e.target.value);
                if (selectedTaskId && !isEditing) setIsEditing(true);
              }}
              disabled={!canEdit}
              className="w-full h-full font-mono text-sm p-4 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
              placeholder="# Your dataset generation script..."
            />
          </div>

          {/* Results Panel */}
          <div className="w-1/2 p-4 bg-gray-50">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-gray-700">Execution Results</h3>
              {selectedTask?.status === 'frozen' && selectedTask.generatedDatasets.length > 0 && (
                <span className="text-sm text-green-600">
                  ✅ {selectedTask.generatedDatasets.length} dataset(s) created
                </span>
              )}
            </div>

            {selectedTask?.status === 'executing' && (
              <div className="text-yellow-600 mb-4">🔄 Executing task...</div>
            )}

            {/* Real-time execution output */}
            {selectedTask && (selectedTask.status === 'executing' || selectedTask.executionOutput) && (
              <div className="mb-4">
                <h4 className="text-sm font-medium text-blue-700 mb-1">
                  Execution Output:
                </h4>
                <div 
                  ref={outputRef}
                  className="bg-black text-green-400 p-3 border rounded text-xs font-mono whitespace-pre-wrap max-h-64 overflow-y-auto"
                >
                  {selectedTask.executionOutput || 'Starting execution...'}
                  {selectedTask.status === 'executing' && (
                    <span className="animate-pulse">█</span>
                  )}
                </div>
              </div>
            )}

            {selectedTask?.error && (
              <div className="mb-4">
                <h4 className="text-sm font-medium text-red-700 mb-1">Error:</h4>
                <pre className="bg-red-50 p-3 border border-red-200 rounded text-sm font-mono whitespace-pre-wrap text-red-800">
                  {selectedTask.error}
                </pre>
              </div>
            )}

            {selectedTask?.generatedDatasets && selectedTask.generatedDatasets.length > 0 && (
              <div className="mb-4">
                <h4 className="text-sm font-medium text-green-700 mb-1">
                  Generated Datasets:
                </h4>
                <div className="bg-white p-3 border rounded text-sm space-y-2">
                  {selectedTask.generatedDatasets.map(dataset => (
                    <div key={dataset.id} className="flex justify-between items-center p-2 bg-gray-50 rounded">
                      <span className="font-medium">{dataset.name}</span>
                      <div className="flex items-center space-x-2">
                        <span className={`px-2 py-1 text-xs rounded ${getStatusBadge(dataset.status)}`}>
                          {dataset.status}
                        </span>
                        <span className="text-xs text-gray-500">
                          {new Date(dataset.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!selectedTask && (
              <div className="text-gray-500 text-sm">
                Select a task from the sidebar or create a new one to see results here.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
