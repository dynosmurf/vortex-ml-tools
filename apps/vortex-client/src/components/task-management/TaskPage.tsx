import React, { useState, useEffect, useCallback } from 'react';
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
          executionOutput: [],
          error: null,
          status: 'executing'
        });
      }
      
      await trpc.datasetTaskService.execute.mutate({ id: task.id });
      
      console.log('🚀 Execution started successfully');
      
    } catch (error) {
      console.error('Failed to execute task:', error);
      
      // Update the UI to show the execution failed
      if (selectedTask && selectedTask.id === task.id) {
        setSelectedTask({
          ...selectedTask,
          status: 'error',
          error: error instanceof Error ? error.message : 'Failed to start execution. Server returned an error.',
          executionOutput: []
        });
      }
      
      // Also update the task in the tasks list
      setTasks(prev => prev.map(t => 
        t.id === task.id 
          ? { 
              ...t, 
              status: 'error' as const,
              error: error instanceof Error ? error.message : 'Failed to start execution. Server returned an error.',
              executionOutput: []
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
