import React from 'react';
import { Visualization } from '../types.ts';

interface VisualizationEditorActionsProps {
  visualization: Visualization | null;
  showCreateForm: boolean;
  canEdit: boolean;
  onCreate: () => void;
  onCancel?: () => void;
  onExecute: () => void;
  onDelete: () => void;
}

export const VisualizationEditorActions: React.FC<VisualizationEditorActionsProps> = ({
  visualization,
  showCreateForm,
  onCreate,
  onCancel,
  onExecute,
  onDelete,
}) => {
  const hasInputDatasets = visualization?.inputDatasets && visualization.inputDatasets.length > 0;
  const canExecute = hasInputDatasets && visualization?.status !== 'executing';

  if (showCreateForm || !visualization) {
    // Creating new visualization
    return (
      <div className="flex items-center space-x-3">
        <button
          onClick={onCancel}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
        >
          Cancel
        </button>
        <button
          onClick={onCreate}
          className="px-4 py-2 text-sm font-medium text-white bg-blue-600 border border-transparent rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
        >
          Create Visualization
        </button>
      </div>
    );
  }

  // Existing visualization
  return (
    <div className="flex items-center space-x-3">
      {(visualization.status === 'draft' || visualization.status === 'completed' || visualization.status === 'error') && (
        <button
          onClick={onExecute}
          disabled={!canExecute}
          className={`px-3 py-1.5 text-sm font-medium border border-transparent rounded-md focus:outline-none focus:ring-2 focus:ring-offset-2 ${
            canExecute
              ? 'text-white bg-green-600 hover:bg-green-700 focus:ring-green-500'
              : 'text-gray-500 bg-gray-300 cursor-not-allowed'
          }`}
          title={!hasInputDatasets ? 'Add input datasets before executing' : ''}
        >
          {visualization.status === 'error' ? 'Retry' : visualization.status === 'completed' ? 'Re-run' : 'Execute'}
        </button>
      )}

      {visualization.status === 'executing' && (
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

      <button
        onClick={onDelete}
        className="px-3 py-1.5 text-sm font-medium text-white bg-red-600 border border-transparent rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500"
      >
        Delete
      </button>
    </div>
  );
};
