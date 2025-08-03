import React from 'react';

interface ActionButtonsProps {
  canEdit: boolean;
  onSave: () => void;
  onCreateNewVersion: () => void;
  onExecute: () => void;
  isFormValid: boolean;
  isExecuting: boolean;
  hasUnsavedChanges: boolean;
}

export const ActionButtons: React.FC<ActionButtonsProps> = ({
  canEdit,
  onSave,
  onCreateNewVersion,
  onExecute,
  isFormValid,
  isExecuting,
  hasUnsavedChanges,
}) => {
  return (
    <div className="flex space-x-3 pt-4 border-t border-gray-200">
      {canEdit && hasUnsavedChanges && (
        <button
          onClick={onSave}
          disabled={!isFormValid}
          className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 disabled:bg-gray-300"
        >
          Save Changes
        </button>
      )}

      {canEdit && (
        <button
          onClick={onCreateNewVersion}
          disabled={!isFormValid || hasUnsavedChanges}
          className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-gray-300"
          title={
            hasUnsavedChanges
              ? 'Save changes before creating a new version'
              : ''
          }
        >
          Create New Version
        </button>
      )}

      <button
        onClick={onExecute}
        disabled={!isFormValid || hasUnsavedChanges || isExecuting}
        className="px-4 py-2 bg-purple-500 text-white rounded hover:bg-purple-600 disabled:bg-gray-300"
        title={hasUnsavedChanges ? 'Save changes before executing' : ''}
      >
        {isExecuting ? 'Executing...' : 'Execute Task'}
      </button>
    </div>
  );
};
