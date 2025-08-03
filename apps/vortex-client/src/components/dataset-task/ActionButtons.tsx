import React from 'react';
import { DatasetGenerationTask } from './DatasetTaskList';

interface ActionButtonsProps {
  selectedTask: DatasetGenerationTask | null;
  selectedTaskId: number | null;
  isEditing: boolean;
  isLoading: boolean;
  name: string;
  script: string;
  canEdit: boolean;
  canExecute: boolean;
  canDelete: boolean;
  onSave: () => void;
  onExecute: () => void;
  onCreateNewVersion: () => void;
  onDelete: () => void;
}

export const ActionButtons: React.FC<ActionButtonsProps> = ({
  selectedTask,
  selectedTaskId,
  isEditing,
  isLoading,
  name,
  script,
  canEdit,
  canExecute,
  canDelete,
  onSave,
  onExecute,
  onCreateNewVersion,
  onDelete,
}) => {
  return (
    <div className="flex space-x-2">
      {canEdit && (
        <button
          onClick={onSave}
          disabled={!name.trim() || !script.trim() || isLoading}
          className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 disabled:bg-gray-300"
        >
          {isLoading
            ? 'Saving...'
            : selectedTaskId && isEditing
              ? 'Update'
              : 'Save'}
        </button>
      )}

      {canExecute && (
        <button
          onClick={onExecute}
          disabled={selectedTask?.status === 'executing' || isLoading}
          className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-gray-300"
        >
          {selectedTask?.status === 'executing'
            ? 'Executing...'
            : selectedTask?.status === 'frozen'
              ? 'Re-run & Compare'
              : 'Execute Task'}
        </button>
      )}

      {selectedTask?.status === 'frozen' && (
        <button
          onClick={onCreateNewVersion}
          disabled={isLoading}
          className="px-4 py-2 bg-purple-500 text-white rounded hover:bg-purple-600 disabled:bg-gray-300"
        >
          Create New Version
        </button>
      )}

      {canDelete && (
        <button
          onClick={onDelete}
          disabled={isLoading}
          className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600 disabled:bg-gray-300"
        >
          Delete
        </button>
      )}

      {selectedTask?.status === 'frozen' && (
        <div className="px-4 py-2 bg-blue-100 text-blue-800 rounded text-sm">
          ❄️ Task is frozen after successful execution
        </div>
      )}
    </div>
  );
};
