import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { trpc } from '../../api';
import { LeftSidebar } from '../common/layout/LeftSidebar';
import { LeftSidebarHeader } from '../common/layout/LeftSidebarHeader';
import { LeftSidebarContent } from '../common/layout/LeftSidebarContent';
import { MainContainer } from '../common/layout/MainContainer';
import { MainContent } from '../common/layout/MainContent'

import { TaskList } from './TaskList';
import TaskEditor, { Task } from './task-editor/TaskEditor';
import { TaskEditorTabType } from './types';

export const TaskPage: React.FC = () => {
  const { taskName, taskVersion, tab } = useParams<{ taskName: string; taskVersion: string; tab: TaskEditorTabType }>();
  const navigate = useNavigate();
  
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [isLatestVersion, setIsLatestVersion] = useState(false);
  const [showLatestOnly, setShowLatestOnly] = useState(true);

  // Helper functions for task name/version management
  const getLatestTaskVersion = useCallback((name: string): Task | null => {
    const tasksWithName = tasks.filter(t => t.name === name);
    if (tasksWithName.length === 0) return null;
    
    return tasksWithName.reduce((latest, current) => 
      current.version > latest.version ? current : latest
    );
  }, [tasks]);

  const findTaskByNameAndVersion = useCallback((name: string, version: string): Task | null => {
    if (version === 'latest') {
      return getLatestTaskVersion(name);
    }
    
    const versionNumber = parseInt(version, 10);
    return tasks.find(t => t.name === name && t.version === versionNumber) || null;
  }, [tasks, getLatestTaskVersion]);

  // Filter tasks based on version view toggle
  const filteredTasks = useCallback(() => {
    // First filter to only show tasks with type="task"
    const taskTypeFiltered = tasks.filter(task => task.type === 'task');
    
    if (showLatestOnly) {
      // Group tasks by name and return only the latest version of each
      const taskGroups = taskTypeFiltered.reduce((groups, task) => {
        if (!groups[task.name] || task.version > groups[task.name].version) {
          groups[task.name] = task;
        }
        return groups;
      }, {} as Record<string, Task>);
      
      return Object.values(taskGroups);
    }
    
    return taskTypeFiltered;
  }, [tasks, showLatestOnly]);

  // Load tasks
  const loadTasks = useCallback(async () => {
    try {
      const taskList = await trpc.taskService.list.query();
      setTasks(taskList);
    } catch (error) {
      console.error('Failed to load tasks:', error);
    }
  }, []);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  // Subscribe to task creation events
  useEffect(() => {
    const createSubscription = trpc.taskService.onTaskCreate.subscribe(undefined, {
      onData: (event) => {
        console.log('Task created event received:', event);
        if (event.payload?.task) {
          const newTask = event.payload.task;
          setTasks(prev => {
            // Check if task already exists to avoid duplicates
            if (prev.find(t => t.id === newTask.id)) {
              return prev;
            }
            return [newTask, ...prev];
          });
          
          // If this new task is a version bump from our currently selected task,
          // immediately switch to the new version for seamless transition
          if (selectedTask && newTask.name === selectedTask.name && newTask.version > selectedTask.version) {
            console.log('New version created, switching to new task version seamlessly');
            setSelectedTask(newTask);
            // Navigate to update URL but without causing a reload since we already have the task
            const currentTab = tab || 'details';
            navigate(`/tasks/${newTask.name}/latest/${currentTab}`, { replace: true });
          }
        }
      },
      onError: (error) => {
        console.error('Task creation subscription error:', error);
      },
    });

    return () => {
      createSubscription.unsubscribe();
    };
  }, [selectedTask, tab, navigate]);

  // Subscribe to task update events
  useEffect(() => {
    const updateSubscription = trpc.taskService.onTaskUpdate.subscribe(undefined, {
      onData: (event) => {
        console.log('Task updated event received:', event);
        if (event.payload?.task) {
          const updatedTask = event.payload.task;
          setTasks(prev => prev.map(t => t.id === updatedTask.id ? updatedTask : t));
          
          // If this is the currently selected task, update it
          if (selectedTask && selectedTask.id === updatedTask.id) {
            setSelectedTask(updatedTask);
          }
        }
      },
      onError: (error) => {
        console.error('Task update subscription error:', error);
      },
    });

    return () => {
      updateSubscription.unsubscribe();
    };
  }, [selectedTask]);

  // Subscribe to task deletion events
  useEffect(() => {
    const deleteSubscription = trpc.taskService.onTaskDelete.subscribe(undefined, {
      onData: (event) => {
        console.log('Task deleted event received:', event);
        if (event.payload?.task) {
          const deletedTask = event.payload.task;
          setTasks(prev => prev.filter(t => t.id !== deletedTask.id));
          
          // If this is the currently selected task, clear selection
          if (selectedTask && selectedTask.id === deletedTask.id) {
            setSelectedTask(null);
            setShowCreateForm(false);
            navigate('/tasks');
          }
        }
      },
      onError: (error) => {
        console.error('Task deletion subscription error:', error);
      },
    });

    return () => {
      deleteSubscription.unsubscribe();
    };
  }, [selectedTask, navigate]);

  // Load task from URL parameters
  useEffect(() => {
    if (taskName && taskVersion && tasks.length > 0) {
      const task = findTaskByNameAndVersion(taskName, taskVersion);
      if (task) {
        setSelectedTask(task);
        setShowCreateForm(false);
        setIsLatestVersion(taskVersion === 'latest');
      }
    }
  }, [taskName, taskVersion, tasks, findTaskByNameAndVersion]);

  const handleTaskSelect = useCallback((task: Task) => {
    // Check if this task is the latest version for its name
    const latestTask = getLatestTaskVersion(task.name);
    const isLatest = latestTask && latestTask.id === task.id;
    
    // Navigate to the task with latest or specific version and current or default tab
    const currentTab = tab && ['details', 'inputs', 'script', 'runs'].includes(tab) ? tab : 'details';
    const version = isLatest ? 'latest' : task.version.toString();
    navigate(`/tasks/${task.name}/${version}/${currentTab}`);
  }, [navigate, tab, getLatestTaskVersion]);

  const handleCreateNew = () => {
    navigate('/tasks');
    setSelectedTask(null);
    setShowCreateForm(true);
  };

  const handleExecute = async (task: Task) => {
    try {
      // Clear previous output and error before executing
      if (selectedTask && selectedTask.id === task.id) {
        setSelectedTask({
          ...selectedTask,
          error: null,
          status: 'executing'
        });
      }
      
      await trpc.taskService.execute.mutate({ id: task.id });
      
      console.log('🚀 Execution started successfully');
      
    } catch (error) {
      console.error('Failed to execute task:', error);
      
      // Update the UI to show the execution failed
      if (selectedTask && selectedTask.id === task.id) {
        setSelectedTask({
          ...selectedTask,
          status: 'error',
          error: error instanceof Error ? error.message : 'Failed to start execution. Server returned an error.',
        });
      }
      
      // Also update the task in the tasks list
      setTasks(prev => prev.map(t => 
        t.id === task.id 
          ? { 
              ...t, 
              status: 'error' as const,
              error: error instanceof Error ? error.message : 'Failed to start execution. Server returned an error.',
            }
          : t
      ));
    }
  };

  const handleTaskUpdate = (updatedTask: Task) => {
    setTasks(prev => prev.map(t => t.id === updatedTask.id ? updatedTask : t));
    setSelectedTask(updatedTask);
    
    // If the task version changed (indicating a new version was created from a completed task),
    // and we're viewing "latest", update the URL to reflect the new version
    if (isLatestVersion && selectedTask && updatedTask.version !== selectedTask.version) {
      const currentTab = tab || 'details';
      navigate(`/tasks/${updatedTask.name}/latest/${currentTab}`);
    }
  };

  const handleTaskCreate = (newTask: Task) => {
    setTasks(prev => [...prev, newTask]);
    
    // Always navigate to the new task with latest version and default tab
    const defaultTab = 'details';
    navigate(`/tasks/${newTask.name}/latest/${defaultTab}`);
    
    setShowCreateForm(false);
    loadTasks(); // Refresh the full list
  };

  const handleTaskDelete = (taskId: number) => {
    setTasks(prev => prev.filter(t => t.id !== taskId));
    setSelectedTask(null);
    setShowCreateForm(false);
    // Navigate back to tasks list when a task is deleted
    navigate('/tasks');
  };

  const handleTabChange = useCallback((newTab: TaskEditorTabType) => {
    if (selectedTask) {
      const version = isLatestVersion ? 'latest' : selectedTask.version.toString();
      navigate(`/tasks/${selectedTask.name}/${version}/${newTab}`);
    }
  }, [navigate, selectedTask, isLatestVersion]);

  const handleCancel = () => {
    navigate('/tasks');
    setSelectedTask(null);
    setShowCreateForm(false);
  };

  return (
    <MainContainer>
      <LeftSidebar width="lg">
        <LeftSidebarHeader>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">
              Tasks
            </h2>
            <button
              onClick={handleCreateNew}
              data-testid="new-task-button"
              className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              New Task
            </button>
          </div>
          
          {/* Sub-header with version toggle */}
          <div className="mt-3 pt-3 border-t border-gray-200">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">
                {showLatestOnly ? 'Latest versions only' : 'All versions'}
              </span>
              <button
                onClick={() => setShowLatestOnly(!showLatestOnly)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
                  showLatestOnly ? 'bg-blue-600' : 'bg-gray-200'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    showLatestOnly ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>
        </LeftSidebarHeader>

        <LeftSidebarContent>
          <TaskList
            tasks={filteredTasks() || []}
            selectedTaskId={selectedTask?.id || null}
            onTaskSelect={handleTaskSelect}
          />
        </LeftSidebarContent>
      </LeftSidebar>

      <MainContent>
        <TaskEditor
          key={selectedTask?.name || 'new-task-editor'}
          selectedTask={selectedTask}
          showCreateForm={showCreateForm}
          initialTab={tab as TaskEditorTabType}
          onTaskUpdate={handleTaskUpdate}
          onTaskCreate={handleTaskCreate}
          onTaskDelete={handleTaskDelete}
          onExecuteTask={handleExecute}
          onCancel={handleCancel}
          onTabChange={handleTabChange}
        />
      </MainContent>
    </MainContainer>
  );
};
