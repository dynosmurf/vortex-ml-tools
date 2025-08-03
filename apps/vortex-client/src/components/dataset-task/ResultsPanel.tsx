import React from 'react';
import { DatasetGenerationTask } from './DatasetTaskList';

interface ResultsPanelProps {
  selectedTask: DatasetGenerationTask | null;
  outputRef: React.RefObject<HTMLDivElement | null>;
  getStatusBadge: (status: string) => string;
}

export const ResultsPanel: React.FC<ResultsPanelProps> = ({
  selectedTask,
  outputRef,
  getStatusBadge,
}) => {
  return (
    <div className="w-1/2 p-4 bg-gray-50 h-full">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-medium text-gray-700">Execution Results</h3>
        {selectedTask?.status === 'frozen' &&
          selectedTask.generatedDatasets.length > 0 && (
            <span className="text-sm text-green-600">
              ✅ {selectedTask.generatedDatasets.length} dataset(s) created
            </span>
          )}
      </div>

      {selectedTask?.status === 'executing' && (
        <div className="text-yellow-600 mb-4">🔄 Executing task...</div>
      )}

      {/* Real-time execution output */}
      {selectedTask &&
        (selectedTask.status === 'executing' ||
          selectedTask.executionOutput) && (
          <div className="mb-4">
            <h4 className="text-sm font-medium text-blue-700 mb-1">
              Execution Output:
            </h4>
            <div
              ref={outputRef}
              className="bg-black text-green-400 p-3 border rounded text-xs font-mono whitespace-pre-wrap max-h-64 overflow-y-auto"
            >
              {selectedTask.executionOutput || 'Starting execution...'}
              {selectedTask.status === 'executing' && (
                <span className="animate-pulse">█</span>
              )}
            </div>
          </div>
        )}

      {selectedTask?.error && (
        <div className="mb-4">
          <h4 className="text-sm font-medium text-red-700 mb-1">Error:</h4>
          <pre className="bg-red-50 p-3 border border-red-200 rounded text-sm font-mono whitespace-pre-wrap text-red-800">
            {selectedTask.error}
          </pre>
        </div>
      )}

      {selectedTask?.generatedDatasets &&
        selectedTask.generatedDatasets.length > 0 && (
          <div className="mb-4">
            <h4 className="text-sm font-medium text-green-700 mb-1">
              Generated Datasets:
            </h4>
            <div className="bg-white p-3 border rounded text-sm space-y-2">
              {selectedTask.generatedDatasets.map(dataset => (
                <div
                  key={dataset.id}
                  className="flex justify-between items-center p-2 bg-gray-50 rounded"
                >
                  <span className="font-medium">{dataset.name}</span>
                  <div className="flex items-center space-x-2">
                    <span
                      className={`px-2 py-1 text-xs rounded ${getStatusBadge(dataset.status)}`}
                    >
                      {dataset.status}
                    </span>
                    <span className="text-xs text-gray-500">
                      {new Date(dataset.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      {!selectedTask && (
        <div className="text-gray-500 text-sm">
          Select a task from the sidebar or create a new one to see results
          here.
        </div>
      )}
    </div>
  );
};
