import React, { useState, useEffect, useRef, useCallback } from 'react';
import { trpc } from '../../../api';
import { TaskDetailsForm } from './TaskDetailsForm';
import { InputsForm } from '../../shared/InputsForm';
import { TaskScriptForm } from './TaskScriptForm';
import { TaskRuns } from '../TaskRuns';
import { TaskEditorActions } from './TaskEditorActions'
import { TaskEditorTabs } from './TaskEditorTabs'
import { VisualizationView } from './VisualizationView';
import { Task, TaskTabType, InputDatasetDependency } from '../../../types/shared';

// Re-export for components that import from here
export type { Task, TaskTabType, InputDatasetDependency } from '../../../types/shared';

type SaveFn<T> = (id: number, data: T) => Promise<void>;

export class AutosaveManager<T extends object> {
  private id: number;
  private lastSaved: T;
  private pending: T | null = null;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly debounceDelay: number;
  private readonly saveFn: SaveFn<T>;

  constructor(id: number, initial: T, saveFn: SaveFn<T>, debounceDelay = 1000) {
    console.log('AutosaveManager initialized with id:', id, 'initial data:', initial);
    this.lastSaved = initial;
    this.saveFn = saveFn;
    this.debounceDelay = debounceDelay;
    this.id = id; // Assuming T has an 'id' field
  }

  update(id: number, data: T, onPending?: () => void) {
    console.log('AutosaveManager.update called with id:', id, 'data:', data);
    if (id !== this.id) return;
    if (JSON.stringify(data) === JSON.stringify(this.lastSaved)) return;

    if (onPending) {
      onPending();
    }

    console.log('AutosaveManager.update: setting pending data');
    this.pending = data;
    if (this.debounceTimer) clearTimeout(this.debounceTimer);

    this.debounceTimer = setTimeout(() => this.flush(), this.debounceDelay);
  }

  async flush() {
    if (!this.pending) return;

    const toSave = this.pending;
    this.pending = null;

    await this.saveFn(this.id, toSave);
    this.lastSaved = toSave;
  }

  forceSaveNow() {
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    return this.flush();
  }
}

interface TaskFormData {
  name: string;
  description: string;
  script: string;
  inputDatasets?: InputDatasetDependency[];
  rerunAutomatically?: boolean;
  tags?: string[];
}

interface TaskEditorProps {
  selectedTask: Task | null;
  showCreateForm: boolean;
  taskType?: 'task' | 'viz'; // For creating new tasks/visualizations
  initialTab?: TaskTabType;
  onTaskUpdate: (task: Task) => void;
  onTaskCreate: (task: Task) => void;
  onTaskDelete: (taskId: number) => void;
  onExecuteTask: (task: Task) => void;
  onCancel: () => void;
  onTabChange?: (tab: TaskTabType) => void;
}

const defaultScript = `# Use task.inputs to access input datasets 
print('task.inputs:', task.inputs);

# Create one or more RawDataset instances
dataset = RawDataset(pd.DataFrame())

# Pass the dataset/s to the task as its output
task.output(dataset)  # ← Set the output dataset for this task
`;

const initialFormData = {
  name: '',
  description: '',
  script: defaultScript,
  tags: [],
  inputDatasets: [],
  rerunAutomatically: false,
};

const taskDataFromTask = (task: Task): TaskFormData => ({
  name: task.name,
  description: task.description,
  script: task.script,
  tags: task.tags || [],
  inputDatasets: task.inputDatasets || [],
  rerunAutomatically: task.rerunAutomatically || false,
});

const TaskEditor: React.FC<TaskEditorProps> = ({
  // Subscribe to task execution updates to refresh when status changes from 'executing'

  selectedTask,
  showCreateForm,
  taskType = 'task',
  initialTab,
  onTaskUpdate,
  onTaskCreate,
  onTaskDelete,
  onCancel,
  onTabChange,
}) => {
  const [activeTab, setActiveTab] = useState<TaskTabType>(initialTab || 'details');
  const [formData, setFormData] = useState<TaskFormData>(selectedTask ? taskDataFromTask(selectedTask) : initialFormData);

  const [saveStatus, setSaveStatus] = useState<'idle' | 'pending' | 'saving' | 'saved' | 'error'>('idle');


  const [tagInput, setTagInput] = useState('');

  // Update active tab when initialTab changes
  useEffect(() => {
    if (initialTab && initialTab !== activeTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab, activeTab]);

  // Handle tab changes and notify parent
  const handleTabChange = useCallback((newTab: TaskTabType) => {
    setActiveTab(newTab);
    if (onTabChange) {
      onTabChange(newTab);
    }
  }, [onTabChange]);

  // Auto-save state


  const handleSave = useCallback(async (id: number, dataToSave?: TaskFormData) => {
    console.log('Auto-saving task:', id, dataToSave);
    try {
      if (!dataToSave) {
        return;
      }

      setSaveStatus('saving');

      const result = await trpc.taskService.update.mutate({
        id,
        name: dataToSave.name,
        description: dataToSave.description,
        script: dataToSave.script,
        tags: dataToSave.tags,
        inputDatasets: dataToSave.inputDatasets,
        rerunAutomatically: dataToSave.rerunAutomatically,
      });

      setSaveStatus('saved');
      onTaskUpdate({ ...result, type: selectedTask?.type || 'task' } as Task);

        // Update existing task
    } catch (error) {
      setSaveStatus('error');
      console.error('Failed to auto-save task:', error);
    }
  }, [onTaskUpdate, selectedTask?.type]);

  const managerRef = useRef<AutosaveManager<TaskFormData>>(null)

  useEffect(() => {
    if (!selectedTask) {
      return;
    }

    // Initialize a new autosave manager if selectedTask changes
    managerRef.current = new AutosaveManager(selectedTask.id, taskDataFromTask(selectedTask), handleSave)

  }, [selectedTask, handleSave]);

  const id = selectedTask?.id;
  useEffect(() => {
    if (managerRef.current && id) {
      // Update the autosave manager with the current form data
      managerRef.current.update(id, formData, () => { setSaveStatus('pending');});
    }
  }, [formData, id])
        
  const handleCreate = useCallback(async (dataToSave?: TaskFormData) => {    
    try {
      if (!dataToSave) {
        return;
      }

      setSaveStatus('saving');
      // Create new task
      const newTask = await trpc.taskService.create.mutate({
        name: dataToSave.name,
        type: taskType,
        description: dataToSave.description,
        script: dataToSave.script,
        inputDatasets: dataToSave.inputDatasets,
        rerunAutomatically: dataToSave.rerunAutomatically || false,
        tags: dataToSave.tags || [],
      });
      // Refetch to get complete task data
      const fullTask = await trpc.taskService.getById.query({
        id: (newTask as { id: number }).id,
      });
      
      if (fullTask) {
        setSaveStatus('saved');
        onTaskCreate({ ...fullTask, type: 'task' } as Task);
      }
      
      // Reset form
      setFormData({
        name: '',
        description: '',
        script: defaultScript,
        tags: [],
        inputDatasets: [],
        rerunAutomatically: false,
      });
    } catch (error) {
      console.error('Failed to create task:', error);
      setSaveStatus('error');
    }
  }, [onTaskCreate, taskType]);

  // Form change handlers
  const handleNameChange = (value: string) => {
    setFormData(prev => ({ ...prev, name: value }));
  };

  const handleDescriptionChange = (value: string) => {
    setFormData(prev => ({ ...prev, description: value }));
  };

  const handleScriptChange = (value: string) => {
    setFormData(prev => ({ ...prev, script: value }));
  };

  const handleInputDatasetsChange = (value: TaskFormData['inputDatasets']) => {
    setFormData(prev => ({ ...prev, inputDatasets: value }));
  };

  const addTag = () => {
    if (tagInput.trim() && !(formData.tags || []).includes(tagInput.trim())) {
      const newTags = [...(formData.tags || []), tagInput.trim()];
      setFormData(prev => ({ ...prev, tags: newTags }));
      setTagInput('');
    }
  };

  const removeTag = (tagToRemove: string) => {
    const newTags = (formData.tags || []).filter(tag => tag !== tagToRemove);
    setFormData(prev => ({ ...prev, tags: newTags }));
  };

  const handleCreateNewVersion = async (task: Task) => {
    try {
      const newTask = await trpc.taskService.createNewVersion.mutate({
        frozenTaskId: task.id,
        updates: {
          name: formData.name,
          description: formData.description,
          script: formData.script,
          tags: formData.tags,
        },
      });
      // Refetch to get complete task data
      const fullTask = await trpc.taskService.getById.query({
        id: (newTask as { id: number }).id,
      });
      if (fullTask) {
        onTaskCreate({ ...fullTask, type: selectedTask?.type || 'task' } as Task);
      }
    } catch (error) {
      console.error('Failed to create new version:', error);
    }
  };

  const handleDelete = async (task: Task) => {
    if (window.confirm('Are you sure you want to delete this task?')) {
      try {
        await trpc.taskService.delete.mutate({ id: task.id });
        onTaskDelete(task.id);
      } catch (error) {
        console.error('Failed to delete task:', error);
      }
    }
  };

  const handleCancel = () => {
    onCancel();
  };


  // Track the current runId for output subscription
  const [currentRunId, setCurrentRunId] = useState<number | null>(null);

  const handleExecute = useCallback(async (selectedTask: Task) => {
    if (!selectedTask) return;
    managerRef.current?.forceSaveNow();
    // Call the execute mutation and get the runId
    try {
      const result = await trpc.taskService.execute.mutate({ id: selectedTask.id });
      if (result && result.runId) {
        setCurrentRunId(result.runId);
      }
    } catch (err) {
      console.error('Failed to start execution:', err);
    }
  }, []);

  const handleRefreshTask = useCallback(async () => {
    if (!selectedTask?.id) return;
    
    try {
      const refreshedTask = await trpc.taskService.getById.query({
        id: selectedTask.id
      });
      console.log("REFRESHING!!!!!", refreshedTask)
      if (refreshedTask && onTaskUpdate) {
        onTaskUpdate({ ...refreshedTask, type: selectedTask?.type || 'task' } as Task);
      }
    } catch (error) {
      console.error('Failed to refresh task:', error);
    }
  }, [selectedTask?.id, selectedTask?.type, onTaskUpdate]);

  useEffect(() => {
    if (!selectedTask || !selectedTask.id) return;
    // Only subscribe if the task is currently executing and has a latest run
    if (selectedTask.status !== 'executing' || !selectedTask.latestRun?.id) return;

    const sub = trpc.runService.onRunUpdate.subscribe(
      { runId: selectedTask.latestRun.id },
      {
        onData: (event) => {
          console.log(">>>>>>>>", event)
          handleRefreshTask()
        },
        onError: (err) => {
          console.error('Task execution subscription error:', err);
        },
      }
    );
    return () => {
      sub.unsubscribe();
    };
  }, [selectedTask, handleRefreshTask]);

  const handleTaskStatusChange = useCallback(async () => {
    // When status changes, refresh the task data from the backend
    await handleRefreshTask();
  }, [handleRefreshTask]);

  // Save status indicator component
  const SaveStatusIndicator = () => {
    if (!selectedTask) return null;

    const getStatusText = () => {
      switch (saveStatus) {
        case 'pending':
          return 'Pending changes...';
        case 'saving':
          return 'Saving...';
        case 'saved':
          return 'Saved';
        case 'error':
          return 'Save failed';
        default:
          return '';
      }
    };

    const getStatusIcon = () => {
      switch (saveStatus) {
        case 'pending':
          return '○';
        case 'saving':
          return '⟳';
        case 'saved':
          return '✓';
        case 'error':
          return '✗';
        default:
          return '';
      }
    };

    const getStatusColor = () => {
      switch (saveStatus) {
        case 'pending':
          return 'text-yellow-600';
        case 'saving':
          return 'text-blue-600';
        case 'saved':
          return 'text-green-600';
        case 'error':
          return 'text-red-600';
        default:
          return 'text-gray-500';
      }
    };

    return (
      <div className={`flex items-center gap-1 text-sm ${getStatusColor()}`}>
        <span className={saveStatus === 'saving' ? 'animate-spin' : ''}>{getStatusIcon()}</span>
        <span>{getStatusText()}</span>
      </div>
    );
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'details':
        return (
          <TaskDetailsForm
            name={formData.name}
            description={formData.description}
            tags={formData.tags || []}
            tagInput={tagInput}
            canEdit={selectedTask?.status !== 'frozen'}
            onNameChange={handleNameChange}
            onDescriptionChange={handleDescriptionChange}
            onTagInputChange={setTagInput}
            onAddTag={addTag}
            onRemoveTag={removeTag}
          />
        );
      case 'inputs':
        return (
          <InputsForm
            inputDatasets={formData.inputDatasets || []}
            canEdit={selectedTask?.status !== 'frozen'}
            onInputDatasetsChange={handleInputDatasetsChange}
            currentTaskId={selectedTask?.id}
          />
        );
      case 'script':
        return (
          <TaskScriptForm
            script={formData.script}
            task={selectedTask}
            canEdit={selectedTask?.status !== 'frozen'}
            onChange={handleScriptChange}
            onTaskStatusChange={handleTaskStatusChange}
            runId={currentRunId}
            onRunIdClear={() => handleRefreshTask()}
          />
        );
      case 'runs':
        return (
          <TaskRuns 
            task={selectedTask}
          />
        );
      case 'view':
        return (
          <VisualizationView
            visualization={selectedTask}
          />
        );
      default:
        return <div>Unknown tab</div>;
    }
  };

  if (!selectedTask && !showCreateForm) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="text-gray-500 text-lg mb-4">
            Select a task or create a new one to get started
          </div>
        </div>
      </div>
    );
  }

  return (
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
                <SaveStatusIndicator />
                {selectedTask.status === 'executing' && (
                  <div className="flex items-center space-x-1 text-xs text-blue-600">
                    <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                    <span>Executing</span>
                  </div>
                )}
              </div>
            )}
          </div>
          <TaskEditorActions
            task={selectedTask}
            showCreateForm={showCreateForm}
            canEdit={selectedTask?.status !== 'frozen'}
            onCreate={() => handleCreate(formData)}
            onCancel={showCreateForm ? handleCancel : undefined}
            onExecute={() => selectedTask && handleExecute(selectedTask)}
            onDelete={() => selectedTask && handleDelete(selectedTask)}
            onCreateNewVersion={() =>
              selectedTask && handleCreateNewVersion(selectedTask)
            }
          />
        </div>
      </div>

      <TaskEditorTabs activeTab={activeTab} onTabChange={handleTabChange} task={selectedTask} />

      <div className="flex-1 overflow-hidden">{renderTabContent()}</div>
    </div>
  );
};

export default TaskEditor;
