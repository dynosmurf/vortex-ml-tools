import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { trpc } from '../../api';
import { LeftSidebar } from '../common/layout/LeftSidebar';
import { LeftSidebarHeader } from '../common/layout/LeftSidebarHeader';
import { LeftSidebarContent } from '../common/layout/LeftSidebarContent';
import { MainContainer } from '../common/layout/MainContainer';
import { MainContent } from '../common/layout/MainContent'

import { TaskList } from './TaskList';
import TaskEditor, { DatasetTask } from './task-editor/TaskEditor';
import { TaskEditorTabType } from './types';

export const TaskPage: React.FC = () => {
  const { taskId, tab } = useParams<{ taskId: string; tab: TaskEditorTabType }>();
  const navigate = useNavigate();
  
  const [tasks, setTasks] = useState<DatasetTask[]>([]);
  const [selectedTask, setSelectedTask] = useState<DatasetTask | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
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

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  // Load task from URL parameters
  useEffect(() => {
    if (taskId && tasks.length > 0) {
      const task = tasks.find(t => t.id === parseInt(taskId, 10));
      if (task) {
        setSelectedTask(task);
        setShowCreateForm(false);
      }
    }
  }, [taskId, tasks]);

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



  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, []);

  const handleTaskSelect = useCallback((task: DatasetTask) => {
    // Navigate to the task with the current or default tab
    const currentTab = tab && ['details', 'inputs', 'script'].includes(tab) ? tab : 'details';
    navigate(`/tasks/${task.id}/${currentTab}`);
  }, [navigate, tab]);

  const handleCreateNew = () => {
    navigate('/tasks');
    setSelectedTask(null);
    setShowCreateForm(true);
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
        console.log('🔄 Starting polling for real-time updates...');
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

  const handleTaskUpdate = (updatedTask: DatasetTask) => {
    setTasks(prev => prev.map(t => t.id === updatedTask.id ? updatedTask : t));
    setSelectedTask(updatedTask);
  };

  const handleTaskCreate = (newTask: DatasetTask) => {
    setTasks(prev => [...prev, newTask]);
    setSelectedTask(newTask);
    setShowCreateForm(false);
    loadTasks(); // Refresh the full list
  };

  const handleTaskDelete = (taskId: number) => {
    setTasks(prev => prev.filter(t => t.id !== taskId));
    setSelectedTask(null);
    setShowCreateForm(false);
  };

  const handleTabChange = useCallback((newTab: TaskEditorTabType) => {
    if (selectedTask) {
      navigate(`/tasks/${selectedTask.id}/${newTab}`);
    }
  }, [navigate, selectedTask]);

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
              className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              New Task
            </button>
          </div>
        </LeftSidebarHeader>

        <LeftSidebarContent>
          <TaskList
            tasks={tasks || []}
            selectedTaskId={selectedTask?.id || null}
            onTaskSelect={handleTaskSelect}
          />
        </LeftSidebarContent>
      </LeftSidebar>

      <MainContent>
        <TaskEditor
          key={selectedTask?.id || 'new-task-editor'}
          selectedTask={selectedTask}
          showCreateForm={showCreateForm}
          isPolling={isPolling}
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
