import React from 'react';

interface TaskData {
  id?: number;
  name: string;
  description?: string;
  status: string;
}

interface TaskHeaderProps {
  task: TaskData | null;
  isCreatingNewTask: boolean;
  isLoading: boolean;
  canEdit: boolean;
  canExecute: boolean;
  canDelete: boolean;
  canCreateNewVersion?: boolean;
  onSave?: () => Promise<void>;
  onExecute: () => Promise<void>;
  onCreateNewVersion?: () => Promise<void>;
  onDelete: () => Promise<void>;
  executeButtonText?: string;
  customActions?: React.ReactNode;
}

export const TaskHeader: React.FC<TaskHeaderProps> = ({
  task,
  isCreatingNewTask,
  canExecute,
  canDelete,
  canCreateNewVersion = false,
  isLoading,
  onExecute,
  onDelete,
  onCreateNewVersion,
  executeButtonText = 'Execute',
  customActions,
}) => {
  const getStatusBadge = (status: string) => {
    const colors = {
      draft: 'bg-gray-100 text-gray-800',
      executing: 'bg-blue-100 text-blue-800',
      completed: 'bg-green-100 text-green-800',
      error: 'bg-red-100 text-red-800',
      frozen: 'bg-purple-100 text-purple-800',
    };
    return (
      colors[status as keyof typeof colors] || 'bg-gray-100 text-gray-800'
    );
  };

  return (
    <div className="bg-white border-b border-gray-200 px-6 py-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <h1 className="text-2xl font-bold text-gray-900">
            {isCreatingNewTask ? 'Create New Task' : task?.name || 'Untitled Task'}
          </h1>
          {task && (
            <span
              className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getStatusBadge(
                task.status
              )}`}
            >
              {task.status.charAt(0).toUpperCase() + task.status.slice(1)}
            </span>
          )}
        </div>

        <div className="flex items-center space-x-3">
          {customActions}
          
          {task?.status === 'frozen' && canCreateNewVersion && onCreateNewVersion && (
            <button
              onClick={onCreateNewVersion}
              disabled={isLoading}
              className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
            >
              Create New Version
            </button>
          )}

          {canExecute && (
            <button
              onClick={onExecute}
              disabled={isLoading}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50"
            >
              {executeButtonText}
            </button>
          )}

          {canDelete && (
            <button
              onClick={onDelete}
              disabled={isLoading}
              className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-red-600 hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50"
            >
              Delete
            </button>
          )}
        </div>
      </div>
      
      {task?.description && (
        <p className="mt-2 text-gray-600">{task.description}</p>
      )}
    </div>
  );
};
