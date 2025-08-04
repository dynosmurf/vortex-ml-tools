import React, { useState, useEffect, useRef, useCallback } from 'react';
import { trpc } from '../../api';
import {
  LeftSidebar,
  LeftSidebarContent,
  LeftSidebarHeader,
  MainContainer,
  MainContent,
} from '../layout';
import { DatasetTaskList } from '../unified-dataset-task';
import TaskEditor, { DatasetTask } from './TaskEditor';

const TaskManagerPage: React.FC = () => {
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

  const handleTaskSelect = (task: DatasetTask) => {
    setSelectedTask(task);
    setShowCreateForm(false);
  };

  const handleCreateNew = () => {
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

  const handleCancel = () => {
    setShowCreateForm(false);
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
        <TaskEditor
          key={selectedTask?.id || 'new-task-editor'}
          selectedTask={selectedTask}
          showCreateForm={showCreateForm}
          isPolling={isPolling}
          onTaskUpdate={handleTaskUpdate}
          onTaskCreate={handleTaskCreate}
          onTaskDelete={handleTaskDelete}
          onExecuteTask={handleExecute}
          onCancel={handleCancel}
        />
      </MainContent>
    </MainContainer>
  );
};

export default TaskManagerPage;
