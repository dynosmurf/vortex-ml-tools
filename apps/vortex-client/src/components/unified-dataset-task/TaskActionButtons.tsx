import React from 'react';
import { DatasetTask } from '../UnifiedDatasetTaskManager';

interface TaskActionButtonsProps {
  task: DatasetTask | null;
  showCreateForm: boolean;
  canEdit: boolean;
  onSave: () => void;
  onCancel: () => void;
  onExecute: () => void;
  onDelete: () => void;
  onCreateNewVersion: () => void;
}

export const TaskActionButtons: React.FC<TaskActionButtonsProps> = ({
  task,
  showCreateForm,
  canEdit,
  onSave,
  onCancel,
  onExecute,
  onDelete,
  onCreateNewVersion,
}) => {
  if (showCreateForm || !task) {
    // Creating new task
    return (
      <div className="flex items-center space-x-3">
        <button
          onClick={onCancel}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
        >
          Cancel
        </button>
        <button
          onClick={onSave}
          className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
        >
          Create Task
        </button>
      </div>
    );
  }

  // Existing task
  return (
    <div className="flex items-center space-x-3">
      {task.status === 'frozen' && (
        <button
          onClick={onCreateNewVersion}
          className="px-3 py-1.5 text-sm font-medium text-blue-700 bg-blue-100 border border-blue-300 rounded-md hover:bg-blue-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
        >
          Create New Version
        </button>
      )}

      {(task.status === 'draft' || task.status === 'frozen' || task.status === 'error') && (
        <button
          onClick={onExecute}
          className="px-3 py-1.5 text-sm font-medium text-white bg-green-600 border border-transparent rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500"
        >
          {task.status === 'frozen' ? 'Run' : task.status === 'error' ? 'Retry' : 'Execute'}
        </button>
      )}

      {task.status === 'executing' && (
        <button
          disabled
          className="px-3 py-1.5 text-sm font-medium text-white bg-blue-500 border border-transparent rounded-md opacity-75 cursor-not-allowed flex items-center"
        >
          <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          Executing...
        </button>
      )}

      {canEdit && (
        <>
          <button
            onClick={onSave}
            className="px-3 py-1.5 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            Update
          </button>
          <button
            onClick={onCancel}
            className="px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            Cancel
          </button>
        </>
      )}

      <button
        onClick={onDelete}
        className="px-3 py-1.5 text-sm font-medium text-white bg-red-600 border border-transparent rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
      >
        Delete
      </button>
    </div>
  );
};
