import React, { useState, useEffect, useCallback, useRef } from 'react';
import { trpc } from '../api';
import {
  DatasetTaskList,
  type DatasetGenerationTask,
} from './dataset-task';
import { 
  TaskTabs, 
  TaskHeader, 
  TaskDetailsForm, 
  ScriptEditor, 
  TaskOutput
} from './common';
import { MainContainer, MainContent } from './layout';

export const DatasetTaskManager: React.FC = () => {
  const [tasks, setTasks] = useState<DatasetGenerationTask[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [selectedTask, setSelectedTask] =
    useState<DatasetGenerationTask | null>(null);
  const [activeTab, setActiveTab] = useState<'details' | 'script' | 'output'>(
    'details'
  );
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
  const [pollingInterval, setPollingInterval] = useState<NodeJS.Timeout | null>(
    null
  );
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
  const loadSelectedTask = useCallback(
    async (id: number) => {
      try {
        const task = await trpc.datasetGenerationTaskService.getById.query({
          id,
        });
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
    },
    [isEditing]
  );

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

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      draft: 'bg-gray-100 text-gray-800',
      executing: 'bg-yellow-100 text-yellow-800',
      completed: 'bg-green-100 text-green-800',
      error: 'bg-red-100 text-red-800',
      frozen: 'bg-blue-100 text-blue-800',
    };
    return (
      statusConfig[status as keyof typeof statusConfig] ||
      'bg-gray-100 text-gray-800'
    );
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
          status: 'executing',
        });
      }

      const result = await trpc.datasetGenerationTaskService.execute.mutate({
        id: selectedTaskId,
      });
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
      await trpc.datasetGenerationTaskService.delete.mutate({
        id: selectedTaskId,
      });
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
      const newTask =
        await trpc.datasetGenerationTaskService.createNewVersion.mutate({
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

  const canEdit =
    !selectedTask ||
    selectedTask?.status === 'draft' ||
    selectedTask?.status === 'error';
  const canExecute = Boolean(
    selectedTask &&
      (selectedTask.status === 'draft' ||
        selectedTask.status === 'error' ||
        selectedTask.status === 'frozen') &&
      !isLoading
  );
  const canDelete = Boolean(selectedTask && selectedTask.status !== 'frozen');

  const renderTabContent = () => {
    switch (activeTab) {
      case 'details':
        return (
          <div className="flex-1 overflow-auto p-6">
            <TaskDetailsForm
              formData={{ name, description, tags }}
              onFormDataChange={data => {
                if (data.name !== undefined) setName(data.name);
                if (data.description !== undefined)
                  setDescription(data.description);
                if (data.tags !== undefined) setTags(data.tags);
                if (selectedTaskId && !isEditing) setIsEditing(true);
              }}
              canEdit={canEdit}
              tagInput={tagInput}
              onTagInputChange={setTagInput}
              onAddTag={handleAddTag}
              onRemoveTag={handleRemoveTag}
              onSave={!selectedTaskId ? handleSave : undefined}
              onCancel={!selectedTaskId ? resetForm : undefined}
              isCreatingNewTask={!selectedTaskId}
              isFormValid={Boolean(name.trim() && script.trim())}
              isLoading={isLoading}
            />
          </div>
        );
      case 'script':
        return (
          <div className="flex-1 overflow-hidden">
            <ScriptEditor
              script={script}
              onChange={setScript}
              canEdit={canEdit}
              isEditing={isEditing}
              selectedTaskId={selectedTaskId}
              setIsEditing={setIsEditing}
              title="Dataset Generation Script"
              description="Write Python code to generate your dataset. The script should return a RawDataset object."
            />
          </div>
        );
      case 'output':
        return (
          <div className="flex-1 overflow-hidden">
            <TaskOutput
              task={selectedTask}
              outputRef={outputRef}
              title="Execution Output"
              emptyMessage="No output available. Execute the task to see results."
            />
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <MainContainer>
      <div className="flex h-full">
        {/* Sidebar - Tasks List */}
        <DatasetTaskList
          tasks={tasks}
          selectedTaskId={selectedTaskId}
          onTaskSelect={setSelectedTaskId}
          onNewTask={resetForm}
          getStatusBadge={getStatusBadge}
        />

        {/* Main Content */}
        <MainContent>
          <div className="flex flex-col h-full">
            {/* Task Header */}
            <TaskHeader
              task={selectedTask}
              isCreatingNewTask={!selectedTaskId}
              isLoading={isLoading}
              canEdit={canEdit}
              canExecute={canExecute}
              canDelete={canDelete}
              canCreateNewVersion={selectedTask?.status === 'frozen'}
              onExecute={handleExecute}
              onCreateNewVersion={handleCreateNewVersion}
              onDelete={handleDelete}
            />

            {/* Task Tabs */}
            <TaskTabs
              activeTab={activeTab}
              onTabChange={(tab) => setActiveTab(tab as 'details' | 'script' | 'output')}
              availableTabs={['details', 'script', 'output']}
              isExecuting={selectedTask?.status === 'executing'}
            />

            {/* Tab Content */}
            <div className="flex-1 overflow-hidden">{renderTabContent()}</div>
          </div>
        </MainContent>
      </div>
    </MainContainer>
  );
};
