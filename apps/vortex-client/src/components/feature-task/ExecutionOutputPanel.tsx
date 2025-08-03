import React from 'react';
import { FeatureTask } from '../FeatureTaskManager';

interface ExecutionOutputPanelProps {
  selectedTask: FeatureTask | null;
}

export const ExecutionOutputPanel: React.FC<ExecutionOutputPanelProps> = ({
  selectedTask,
}) => {
  return (
    <div className="border-l border-gray-200 p-6 bg-gray-50 h-full">
      <h3 className="text-lg font-medium text-gray-900 mb-4">
        Execution Output
      </h3>
      {selectedTask?.executionOutput ? (
        <div className="bg-white rounded-md border border-gray-200 h-[500px] overflow-auto">
          <pre className="p-4 text-sm text-gray-800 whitespace-pre-wrap">
            {selectedTask.executionOutput}
          </pre>
        </div>
      ) : selectedTask?.error ? (
        <div className="bg-red-50 border border-red-200 rounded-md h-[500px] overflow-auto">
          <pre className="p-4 text-sm text-red-800 whitespace-pre-wrap">
            {selectedTask.error}
          </pre>
        </div>
      ) : (
        <div className="bg-white rounded-md border border-gray-200 h-[500px] flex items-center justify-center">
          <p className="text-gray-500">
            {selectedTask
              ? 'No execution output yet'
              : 'Select a task to view output'}
          </p>
        </div>
      )}
    </div>
  );
};
