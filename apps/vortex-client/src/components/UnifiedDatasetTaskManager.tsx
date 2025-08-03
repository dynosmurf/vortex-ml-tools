import React, { useState, useEffect, useRef, useCallback } from 'react';
import { trpc } from '../api';
import {
  LeftSidebar,
  LeftSidebarContent,
  LeftSidebarHeader,
  MainContainer,
  MainContent,
} from './layout';

import {
  DatasetTaskList,
  DetailsTab,
  ScriptTab,
  RunHistoryTab,
  TaskActionButtons,
  DatasetTaskTabs,
} from './unified-dataset-task';

export type DatasetTaskTabType = 'details' | 'inputs' | 'script' | 'history';

export interface InputColumnSpec {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'date';
  required: boolean;
  description?: string;
}

export interface InputDatasetDependency {
  datasetId: number;
  datasetName?: string;
  version?: number;
  requiredColumns?: InputColumnSpec[];
}

export interface DatasetTask {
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
  inputDatasets: InputDatasetDependency[] | null;
  rerunAutomatically: boolean;
  generatedDatasets: Array<{
    id: number;
    name: string;
    status: 'completed' | 'error';
    createdAt: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

export interface RawDataset {
  id: number;
  name: string;
  description: string;
  version: number;
  schema?: Record<string, string> | null;
  metadata?: Record<string, unknown> | null;
  createdAt: Date;
  updatedAt: Date;
}

interface TaskFormData {
  name: string;
  description: string;
  script: string;
  inputDatasets?: InputDatasetDependency[];
  rerunAutomatically?: boolean;
  tags?: string[];
}

const UnifiedDatasetTaskManager: React.FC = () => {
  const [tasks, setTasks] = useState<DatasetTask[]>([]);
  const [selectedTask, setSelectedTask] = useState<DatasetTask | null>(null);
  const [activeTab, setActiveTab] = useState<DatasetTaskTabType>('details');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formData, setFormData] = useState<TaskFormData>({
    name: '',
    description: '',
    script: '',
    tags: [],
    inputDatasets: [],
    rerunAutomatically: false,
  });
  const [tagInput, setTagInput] = useState('');
  const outputRef = useRef<HTMLDivElement>(null);
  const [isPolling, setIsPolling] = useState(false);
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const selectedTaskIdRef = useRef<number | null>(null);

  // Update the ref when selectedTask changes
  useEffect(() => {
    selectedTaskIdRef.current = selectedTask?.id ?? null;
  }, [selectedTask?.id]);

  // Load tasks
  const loadTasks = useCallback(async () => {
    try {
      const taskList = await trpc.datasetTaskService.list.query();
      setTasks(taskList);
    } catch (error) {
      console.error('Failed to load tasks:', error);
    }
  }, []);

  // Load a specific task by ID to get latest data
  const refreshTask = useCallback(async (taskId: number) => {
    try {
      const task = await trpc.datasetTaskService.getById.query({ id: taskId });
      if (task) {
        setTasks(prev => prev.map(t => t.id === taskId ? task : t));
        setSelectedTask(current => current?.id === taskId ? task : current);
      }
    } catch (error) {
      console.error(`Failed to refresh task ${taskId}:`, error);
      // If task refresh fails, we might want to check if it's still executing
      // and handle potential status changes on server error
      setSelectedTask(current => {
        if (current?.id === taskId && current.status === 'executing') {
          return {
            ...current,
            status: 'error',
            error: 'Failed to get execution updates from server'
          };
        }
        return current;
      });
    }
  }, []);

  // Manual start/stop polling functions (for execute and cleanup)
  const startPolling = useCallback(() => {
    console.log('▶️ Manually starting polling...');
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
    }
    
    setIsPolling(true);
    
    let pollCount = 0;
    
    // Start polling immediately, then continue every 2 seconds
    const pollOnce = async () => {
      try {
        pollCount++;
        console.log(`🔄 Polling for executing tasks (attempt ${pollCount})...`);
        // Get fresh task list to avoid stale closure
        const freshTasks = await trpc.datasetTaskService.list.query();
        
        const executingTasks = freshTasks.filter(task => task.status === 'executing');
        console.log(`📊 Found ${executingTasks.length} executing tasks:`, executingTasks.map(t => `${t.name} (${t.id})`));
        
        // Always update tasks with fresh data
        setTasks(freshTasks);
        
        // Update selected task if we have one selected (regardless of execution status)
        const selectedTaskId = selectedTaskIdRef.current;
        if (selectedTaskId) {
          const updatedSelectedTask = freshTasks.find(task => task.id === selectedTaskId);
          if (updatedSelectedTask) {
            console.log(`🎯 Updating selected task: ${updatedSelectedTask.name} (status: ${updatedSelectedTask.status})`);
            setSelectedTask(updatedSelectedTask);
          }
        }
        
        return executingTasks.length;
      } catch (error) {
        console.error('Polling error:', error);
        return 0; // Assume no executing tasks on error
      }
    };
    
    // Poll immediately first
    pollOnce().then(() => {
      // Set up interval for subsequent polls
      pollingIntervalRef.current = setInterval(async () => {
        const count = await pollOnce();
        
        // Only stop polling if no executing tasks found AND we've polled at least 5 times
        // This gives the server time to update the status
        if (count === 0 && pollCount >= 5) {
          console.log('⏹️ No executing tasks after multiple polls, stopping polling');
          setIsPolling(false);
          if (pollingIntervalRef.current) {
            clearInterval(pollingIntervalRef.current);
            pollingIntervalRef.current = null;
          }
        }
      }, 1000); // Poll every 1 second after the first immediate poll
    });
  }, []); // Empty deps - all values used are from refs or stable setters

  // Load available datasets - commented out for now since not used
  // const loadAvailableDatasets = useCallback(async () => {
  //   try {
  //     const datasets = await trpc.rawDatasetService.list.query();
  //     setAvailableDatasets(datasets);
  //   } catch (error) {
  //     console.error('Failed to load datasets:', error);
  //   }
  // }, []);

  useEffect(() => {
    loadTasks();
    // loadAvailableDatasets();
  }, [loadTasks]);

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, []);

  // Auto-scroll output when it updates
  useEffect(() => {
    if (outputRef.current && selectedTask?.executionOutput) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [selectedTask?.executionOutput]);

  const handleTaskSelect = (task: DatasetTask) => {
    setSelectedTask(task);
    setActiveTab('details');
    setShowCreateForm(false);
  };

  const handleCreateNew = () => {
    setSelectedTask(null);
    setShowCreateForm(true);
    setActiveTab('details');
    setFormData({
      name: '',
      description: '',
      script: '',
      tags: [],
      inputDatasets: [],
      rerunAutomatically: false,
    });
  };

  const handleExecute = async (task: DatasetTask) => {
    try {
      // Clear previous output and error before executing
      if (selectedTask && selectedTask.id === task.id) {
        setSelectedTask({
          ...selectedTask,
          executionOutput: '',
          error: null,
          status: 'executing'
        });
      }
      
      await trpc.datasetTaskService.execute.mutate({ id: task.id });
      
      // Wait a moment for the server to update the task status, then start polling
      console.log('🚀 Execution started, waiting for server to update status...');
      setTimeout(() => {
        console.log('� Starting polling for real-time updates...');
        startPolling();
      }, 500); // Wait 500ms for server to process
      
    } catch (error) {
      console.error('Failed to execute task:', error);
      
      // Update the UI to show the execution failed
      if (selectedTask && selectedTask.id === task.id) {
        setSelectedTask({
          ...selectedTask,
          status: 'error',
          error: error instanceof Error ? error.message : 'Failed to start execution. Server returned an error.',
          executionOutput: null
        });
      }
      
      // Also update the task in the tasks list
      setTasks(prev => prev.map(t => 
        t.id === task.id 
          ? { 
              ...t, 
              status: 'error' as const,
              error: error instanceof Error ? error.message : 'Failed to start execution. Server returned an error.',
              executionOutput: null
            }
          : t
      ));
    }
  };

  const handleDelete = async (task: DatasetTask) => {
    if (window.confirm('Are you sure you want to delete this task?')) {
      try {
        await trpc.datasetTaskService.delete.mutate({ id: task.id });
        setSelectedTask(null);
        setShowCreateForm(false);
        await loadTasks();
      } catch (error) {
        console.error('Failed to delete task:', error);
      }
    }
  };

  const handleCreateNewVersion = async (task: DatasetTask) => {
    try {
      const newTask = await trpc.datasetTaskService.createNewVersion.mutate({
        frozenTaskId: task.id,
        updates: {
          name: formData.name,
          description: formData.description,
          script: formData.script,
          tags: formData.tags,
        },
      });
      // Refetch to get complete task data
      const fullTask = await trpc.datasetTaskService.getById.query({
        id: newTask.id,
      });
      setSelectedTask(fullTask);
      setShowCreateForm(false);
      await loadTasks();
    } catch (error) {
      console.error('Failed to create new version:', error);
    }
  };

  const addTag = () => {
    if (tagInput.trim() && !(formData.tags || []).includes(tagInput.trim())) {
      setFormData(prev => ({
        ...prev,
        tags: [...(prev.tags || []), tagInput.trim()],
      }));
      setTagInput('');
    }
  };

  const removeTag = (tagToRemove: string) => {
    setFormData(prev => ({
      ...prev,
      tags: (prev.tags || []).filter(tag => tag !== tagToRemove),
    }));
  };

  const handleSave = async () => {
    try {
      if (selectedTask) {
        // Update existing task
        const updatedTask = await trpc.datasetTaskService.update.mutate({
          id: selectedTask.id,
          name: formData.name,
          description: formData.description,
          script: formData.script,
          tags: formData.tags,
          inputDatasets: formData.inputDatasets,
          rerunAutomatically: formData.rerunAutomatically,
        });
        // Refetch to get complete task data
        const fullTask = await trpc.datasetTaskService.getById.query({
          id: updatedTask.id,
        });
        setSelectedTask(fullTask);
      } else {
        // Create new task
        const newTask = await trpc.datasetTaskService.create.mutate({
          name: formData.name,
          description: formData.description,
          script: formData.script,
          inputDatasets: formData.inputDatasets,
          rerunAutomatically: formData.rerunAutomatically || false,
          tags: formData.tags || [],
        });
        // Refetch to get complete task data
        const fullTask = await trpc.datasetTaskService.getById.query({
          id: newTask.id,
        });
        setSelectedTask(fullTask);
        setFormData({
          name: '',
          description: '',
          script: '',
          tags: [],
          inputDatasets: [],
          rerunAutomatically: false,
        });
        setShowCreateForm(false);
      }
      await loadTasks();
    } catch (error) {
      console.error('Failed to save task:', error);
    }
  };

  const handleCancel = () => {
    setShowCreateForm(false);
    if (selectedTask) {
      // Reset form to current task data
      setFormData({
        name: selectedTask.name,
        description: selectedTask.description,
        script: selectedTask.script,
        tags: selectedTask.tags,
        inputDatasets: selectedTask.inputDatasets || [],
        rerunAutomatically: selectedTask.rerunAutomatically,
      });
    }
  };

  // Update form data when task is selected
  useEffect(() => {
    if (selectedTask && !showCreateForm) {
      setFormData({
        name: selectedTask.name,
        description: selectedTask.description,
        script: selectedTask.script,
        tags: selectedTask.tags,
        inputDatasets: selectedTask.inputDatasets || [],
        rerunAutomatically: selectedTask.rerunAutomatically,
      });
    }
  }, [selectedTask, showCreateForm]);

  const renderTabContent = () => {
    switch (activeTab) {
      case 'details':
        return (
          <DetailsTab
            name={formData.name}
            description={formData.description}
            tags={formData.tags || []}
            tagInput={tagInput}
            canEdit={selectedTask?.status !== 'frozen'}
            onNameChange={name => setFormData(prev => ({ ...prev, name }))}
            onDescriptionChange={description =>
              setFormData(prev => ({ ...prev, description }))
            }
            onTagInputChange={setTagInput}
            onAddTag={addTag}
            onRemoveTag={removeTag}
          />
        );
      case 'inputs':
        return (
          <div className="p-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">
              Input Datasets
            </h3>
            <p className="text-gray-500">
              Input dataset configuration will be implemented here.
            </p>
            {/* TODO: Implement InputsTab with new inputDatasets structure */}
          </div>
        );
      case 'script':
        return (
          <ScriptTab
            script={formData.script}
            task={selectedTask}
            canEdit={selectedTask?.status !== 'frozen'}
            onChange={script => setFormData(prev => ({ ...prev, script }))}
          />
        );
      case 'history':
        return <RunHistoryTab task={selectedTask} />;
      default:
        return <div>Unknown tab</div>;
    }
  };

  return (
    <MainContainer>
      <LeftSidebar width="lg">
        <LeftSidebarHeader>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">
              Dataset Tasks
            </h2>
            <button
              onClick={handleCreateNew}
              className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              New Task
            </button>
          </div>
        </LeftSidebarHeader>

        <LeftSidebarContent>
          <DatasetTaskList
            tasks={tasks || []}
            selectedTaskId={selectedTask?.id || null}
            onTaskSelect={handleTaskSelect}
          />
        </LeftSidebarContent>
      </LeftSidebar>

      <MainContent>
        {selectedTask || showCreateForm ? (
          <div className="h-full flex flex-col">
            {/* Task Header with Actions */}
            <div className="px-6 py-4 border-gray-200">
              <div className="flex items-center justify-between">
                <div>
                  <h1 className="text-2xl font-semibold text-gray-900">
                    {showCreateForm ? 'Create New Task' : selectedTask?.name}
                  </h1>
                  {selectedTask && (
                    <div className="flex items-center space-x-3 mt-1">
                      <span
                        className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                          selectedTask.status === 'completed'
                            ? 'bg-green-100 text-green-800'
                            : selectedTask.status === 'frozen'
                              ? 'bg-blue-100 text-blue-800'
                              : selectedTask.status === 'executing'
                                ? 'bg-yellow-100 text-yellow-800'
                                : selectedTask.status === 'error'
                                  ? 'bg-red-100 text-red-800'
                                  : 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {selectedTask.status}
                      </span>
                      <span className="text-sm text-gray-500">
                        v{selectedTask.version}
                      </span>
                      {isPolling && (
                        <div className="flex items-center space-x-1 text-xs text-blue-600">
                          <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                          <span>Live updates</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <TaskActionButtons
                  task={selectedTask}
                  showCreateForm={showCreateForm}
                  canEdit={selectedTask?.status !== 'frozen'}
                  onSave={handleSave}
                  onCancel={handleCancel}
                  onExecute={() => selectedTask && handleExecute(selectedTask)}
                  onDelete={() => selectedTask && handleDelete(selectedTask)}
                  onCreateNewVersion={() =>
                    selectedTask && handleCreateNewVersion(selectedTask)
                  }
                />
              </div>
            </div>

            <DatasetTaskTabs activeTab={activeTab} onTabChange={setActiveTab} />

            <div className="flex-1 overflow-hidden">{renderTabContent()}</div>
          </div>
        ) : (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <div className="text-gray-500 text-lg mb-4">
                Select a task or create a new one to get started
              </div>
            </div>
          </div>
        )}
      </MainContent>
    </MainContainer>
  );
};

export default UnifiedDatasetTaskManager;
