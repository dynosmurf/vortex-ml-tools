import React, { useState, useEffect, useRef, useCallback } from 'react';
import { trpc } from '../api';
import {
  FeatureTaskList,
  FeatureTaskDetailsForm,
  InputsTab,
} from './feature-task';
import { 
  TaskHeader, 
  TaskTabs, 
  ScriptEditor, 
  TaskOutput 
} from './common';
import { MainContainer, MainContent } from './layout';

export interface InputColumnSpec {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'date';
  required: boolean;
  description?: string;
}

export interface FeatureTask {
  id: number;
  name: string;
  description: string;
  script: string;
  tags: string[];
  status: 'draft' | 'executing' | 'completed' | 'error' | 'frozen';
  error: string | null;
  executionOutput: string | null;
  version: number;
  frozenFromTaskId: number | null;
  inputDatasetId: number;
  inputDataset: {
    id: number;
    name: string;
    description: string;
    version: number;
  };
  expectedColumns: InputColumnSpec[];
  rerunAutomatically: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface RawDataset {
  id: number;
  name: string;
  description: string;
  version: number;
  sourceType?: 'generation' | 'feature' | 'finalize';
}

export const FeatureTaskManager: React.FC = () => {
  const [tasks, setTasks] = useState<FeatureTask[]>([]);
  const [availableDatasets, setAvailableDatasets] = useState<RawDataset[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [selectedTask, setSelectedTask] = useState<FeatureTask | null>(null);
  const [isCreatingNewTask, setIsCreatingNewTask] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [pollingInterval, setPollingInterval] = useState<NodeJS.Timeout | null>(
    null
  );
  const [activeTab, setActiveTab] = useState<
    'details' | 'inputs' | 'script' | 'output'
  >('details');

  // Output ref for auto-scrolling
  const outputRef = useRef<HTMLDivElement>(null);

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    script: '',
    tags: [] as string[],
    inputDatasetId: 0,
    expectedColumns: [] as InputColumnSpec[],
    rerunAutomatically: false,
  });

  const [tagInput, setTagInput] = useState('');
  const [newColumn, setNewColumn] = useState<InputColumnSpec>({
    name: '',
    type: 'string',
    required: true,
    description: '',
  });

  // Load tasks
  const loadTasks = async () => {
    try {
      const list = await trpc.featureTaskService.list.query();
      setTasks(list);
    } catch (error) {
      console.error('Failed to load feature tasks:', error);
    }
  };

  // Load available datasets
  const loadAvailableDatasets = async () => {
    try {
      const list = await trpc.rawDatasetService.list.query();
      setAvailableDatasets(list);
    } catch (error) {
      console.error('Failed to load datasets:', error);
    }
  };

  // Load selected task
  const loadSelectedTask = useCallback(async (id: number) => {
    try {
      const task = await trpc.featureTaskService.getById.query({ id });
      setSelectedTask(task);

      if (task) {
        setFormData({
          name: task.name,
          description: task.description,
          script: task.script,
          tags: task.tags,
          inputDatasetId: task.inputDatasetId,
          expectedColumns: task.expectedColumns,
          rerunAutomatically: task.rerunAutomatically,
        });
      }
    } catch (error) {
      console.error('Failed to load feature task:', error);
    }
  }, []);

  // Initial load
  useEffect(() => {
    loadTasks();
    loadAvailableDatasets();
  }, []);

  // Poll for executing tasks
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
    } else if (pollingInterval) {
      clearInterval(pollingInterval);
      setPollingInterval(null);
    }
  }, [tasks, selectedTaskId, pollingInterval, loadSelectedTask]);

  // Clean up polling on unmount
  useEffect(() => {
    return () => {
      if (pollingInterval) {
        clearInterval(pollingInterval);
      }
    };
  }, [pollingInterval]);

  // Handle tab switching when task selection changes
  useEffect(() => {
    // If on output tab but no saved task is selected, switch to details tab
    if (activeTab === 'output' && (!selectedTask || !selectedTask.id)) {
      setActiveTab('details');
    }
  }, [selectedTask, activeTab]);

  // Auto-scroll execution output to bottom
  useEffect(() => {
    if (outputRef.current && selectedTask?.status === 'executing') {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [selectedTask?.executionOutput, selectedTask?.status]);

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      script: '',
      tags: [],
      inputDatasetId: 0,
      expectedColumns: [],
      rerunAutomatically: false,
    });
    setTagInput('');
    setNewColumn({
      name: '',
      type: 'string',
      required: true,
      description: '',
    });
    setSelectedTaskId(null);
    setSelectedTask(null);
    setIsCreatingNewTask(true);
    setActiveTab('details');
  };

  const handleTaskSelect = (task: FeatureTask) => {
    setSelectedTaskId(task.id);
    setIsCreatingNewTask(false);
    loadSelectedTask(task.id);
  };

  const handleExecute = async () => {
    if (!selectedTaskId) return;

    setIsLoading(true);
    try {
      // Switch to output tab to show execution progress
      setActiveTab('output');

      // Clear previous execution output
      if (selectedTask) {
        setSelectedTask({
          ...selectedTask,
          executionOutput: null,
          status: 'executing',
        });
      }

      const result = await trpc.featureTaskService.execute.mutate({
        id: selectedTaskId,
      });
      console.log('Execution result:', result);
      await loadSelectedTask(selectedTaskId);
      await loadTasks();
    } catch (error) {
      console.error('Failed to execute feature task:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedTaskId) return;

    setIsLoading(true);
    try {
      await trpc.featureTaskService.delete.mutate({ id: selectedTaskId });
      await loadTasks();
      setSelectedTaskId(null);
      setSelectedTask(null);
      setIsCreatingNewTask(false);
    } catch (error) {
      console.error('Failed to delete feature task:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateNewVersion = async () => {
    if (!selectedTaskId || !selectedTask) return;

    setIsLoading(true);
    try {
      const newTask = await trpc.featureTaskService.createNewVersion.mutate({
        frozenTaskId: selectedTaskId,
        updates: {
          name: selectedTask.name,
          description: selectedTask.description,
          script: selectedTask.script,
          tags: selectedTask.tags,
          inputDatasetId: selectedTask.inputDatasetId,
          expectedColumns: selectedTask.expectedColumns,
          rerunAutomatically: selectedTask.rerunAutomatically,
        },
      });

      // Switch to the new task
      setSelectedTaskId(newTask.id);
      setIsCreatingNewTask(false);
      await loadTasks();
    } catch (error) {
      console.error('Failed to create new version:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const addTag = () => {
    if (tagInput.trim() && !formData.tags.includes(tagInput.trim())) {
      setFormData(prev => ({
        ...prev,
        tags: [...prev.tags, tagInput.trim()],
      }));
      setTagInput('');
    }
  };

  const removeTag = (tag: string) => {
    setFormData(prev => ({
      ...prev,
      tags: prev.tags.filter(t => t !== tag),
    }));
  };

  const addExpectedColumn = () => {
    if (
      newColumn.name.trim() &&
      !formData.expectedColumns.find(col => col.name === newColumn.name)
    ) {
      setFormData(prev => ({
        ...prev,
        expectedColumns: [...prev.expectedColumns, { ...newColumn }],
      }));
      setNewColumn({
        name: '',
        type: 'string',
        required: true,
        description: '',
      });
    }
  };

  const removeExpectedColumn = (columnName: string) => {
    setFormData(prev => ({
      ...prev,
      expectedColumns: prev.expectedColumns.filter(
        col => col.name !== columnName
      ),
    }));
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

  return (
    <MainContainer>
      <div className="flex h-full">
        {/* Tasks List */}
        <FeatureTaskList
          tasks={tasks}
          selectedTaskId={selectedTaskId}
          onTaskSelect={handleTaskSelect}
          onNewTask={resetForm}
        />

        {/* Main Content with Tabs */}
        <MainContent>
          <div className="flex h-full">
            <div className="flex-1 p-6">
              {selectedTask || isCreatingNewTask ? (
                <div>
                  {/* Header */}
                  <TaskHeader
                    task={selectedTask}
                    isCreatingNewTask={isCreatingNewTask}
                    isLoading={isLoading}
                    canEdit={canEdit}
                    canExecute={canExecute}
                    canDelete={selectedTask?.status !== 'frozen'}
                    canCreateNewVersion={selectedTask?.status === 'frozen'}
                    onExecute={handleExecute}
                    onCreateNewVersion={handleCreateNewVersion}
                    onDelete={handleDelete}
                  />

                  {/* Tabs */}
                  <TaskTabs
                    activeTab={activeTab}
                    onTabChange={(tab) => setActiveTab(tab as 'details' | 'inputs' | 'script' | 'output')}
                    availableTabs={selectedTask && selectedTask.id ? ['details', 'inputs', 'script', 'output'] : ['details', 'inputs', 'script']}
                    isExecuting={selectedTask?.status === 'executing'}
                  />

                  {/* Tab Content */}
                  <div className="mt-6">
                    {activeTab === 'details' ? (
                      <FeatureTaskDetailsForm
                        formData={formData}
                        onFormDataChange={data =>
                          setFormData(prev => ({ ...prev, ...data }))
                        }
                        canEdit={canEdit}
                        tagInput={tagInput}
                        onTagInputChange={setTagInput}
                        onAddTag={addTag}
                        onRemoveTag={removeTag}
                        availableDatasets={availableDatasets}
                      />
                    ) : activeTab === 'inputs' ? (
                      <InputsTab
                        formData={formData}
                        onFormDataChange={data =>
                          setFormData(prev => ({ ...prev, ...data }))
                        }
                        availableDatasets={availableDatasets}
                        canEdit={canEdit}
                        newColumn={newColumn}
                        onNewColumnChange={column =>
                          setNewColumn(prev => ({ ...prev, ...column }))
                        }
                        onAddColumn={addExpectedColumn}
                        onRemoveColumn={removeExpectedColumn}
                      />
                    ) : activeTab === 'script' ? (
                      <ScriptEditor
                        script={formData.script}
                        onChange={script =>
                          setFormData(prev => ({ ...prev, script }))
                        }
                        canEdit={canEdit}
                        title="Feature Engineering Script"
                        description="Write Python code to transform the input dataset. The input DataFrame is available as 'input_df'. Create your result DataFrame as 'output_df'."
                      />
                    ) : activeTab === 'output' ? (
                      <TaskOutput
                        task={selectedTask}
                        outputRef={outputRef}
                        title="Feature Engineering Output"
                        emptyMessage="No execution output yet. Run the feature engineering task to see results."
                      />
                    ) : null}
                  </div>
                </div>
              ) : (
                <div className="h-full flex items-center justify-center">
                  <div className="text-center">
                    <div className="text-gray-400 mb-4">
                      <svg
                        className="mx-auto h-12 w-12"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
                        />
                      </svg>
                    </div>
                    <h3 className="text-lg font-medium text-gray-900 mb-2">
                      No Task Selected
                    </h3>
                    <p className="text-gray-500">
                      Select a task from the list or create a new task to get
                      started
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </MainContent>
      </div>
    </MainContainer>
  );
};
