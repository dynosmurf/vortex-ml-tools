import React, { useState } from 'react';
import { FinalizeTask } from './FinalizeTaskList';
import { TaskTabs } from './TaskTabs';

interface TaskDetailsViewProps {
  task: FinalizeTask;
  onExecute: (id: number) => void;
  onDelete: (id: number) => void;
}

export const TaskDetailsView: React.FC<TaskDetailsViewProps> = ({
  task,
  onExecute,
  onDelete,
}) => {
  const [activeTab, setActiveTab] = useState<
    'details' | 'data-sources' | 'script' | 'output'
  >('details');

  // Show output tab if task has been executed (has output or error)
  const showOutputTab = !!(task.executionOutput || task.error);

  const renderTabContent = () => {
    switch (activeTab) {
      case 'details':
        return (
          <div className="space-y-6">
            {/* Basic Information */}
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-3">
                Basic Information
              </h3>
              <div className="bg-gray-50 p-4 rounded-lg">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <dt className="text-sm font-medium text-gray-600">Name</dt>
                    <dd className="text-sm text-gray-900 mt-1">{task.name}</dd>
                  </div>
                  <div>
                    <dt className="text-sm font-medium text-gray-600">
                      Status
                    </dt>
                    <dd className="text-sm text-gray-900 mt-1">
                      <span
                        className={`px-2 py-1 text-xs font-medium rounded-full ${
                          task.status === 'draft'
                            ? 'bg-yellow-100 text-yellow-800'
                            : task.status === 'frozen'
                              ? 'bg-green-100 text-green-800'
                              : 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {task.status === 'draft' ? 'Draft' : 'Frozen'}
                      </span>
                    </dd>
                  </div>
                </div>
                {task.description && (
                  <div className="mt-4">
                    <dt className="text-sm font-medium text-gray-600">
                      Description
                    </dt>
                    <dd className="text-sm text-gray-900 mt-1">
                      {task.description}
                    </dd>
                  </div>
                )}
              </div>
            </div>

            {/* Tags */}
            {task.tags && task.tags.length > 0 && (
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-3">Tags</h3>
                <div className="flex flex-wrap gap-2">
                  {task.tags.map(tag => (
                    <span
                      key={tag}
                      className="px-3 py-1 text-sm bg-green-100 text-green-800 rounded-full"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Actions */}
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-3">
                Actions
              </h3>
              <div className="flex space-x-3">
                {task.status === 'draft' && (
                  <button
                    onClick={() => onExecute(task.id)}
                    className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 flex items-center"
                  >
                    <svg
                      className="w-4 h-4 mr-2"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M14.828 14.828a4 4 0 01-5.656 0M9 10h1m4 0h1m-6 4h1m4 0h1m-6-8h1m4 0h1m-6 4h1m4 0h1M7 7h10a2 2 0 012 2v10a2 2 0 01-2 2H7a2 2 0 01-2-2V9a2 2 0 012-2z"
                      />
                    </svg>
                    Execute
                  </button>
                )}
                {task.status === 'frozen' && (
                  <button
                    onClick={() => onExecute(task.id)}
                    className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 flex items-center"
                  >
                    <svg
                      className="w-4 h-4 mr-2"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                      />
                    </svg>
                    Re-execute
                  </button>
                )}
                <button
                  onClick={() => onDelete(task.id)}
                  className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600 flex items-center"
                >
                  <svg
                    className="w-4 h-4 mr-2"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                  </svg>
                  Delete
                </button>
              </div>
            </div>
          </div>
        );

      case 'data-sources':
        return (
          <div className="space-y-6">
            {/* Base Dataset */}
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-3">
                Base Dataset
              </h3>
              <div className="bg-blue-50 p-4 rounded-lg">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="text-sm font-medium text-blue-900">
                      {task.baseDataset.name}
                    </h4>
                    {task.baseDataset.description && (
                      <p className="text-sm text-blue-700 mt-1">
                        {task.baseDataset.description}
                      </p>
                    )}
                  </div>
                  <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded">
                    Base
                  </span>
                </div>
              </div>
            </div>

            {/* Feature Datasets */}
            {task.selectedFeatures.length > 0 && (
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-3">
                  Feature Datasets
                </h3>
                <div className="space-y-3">
                  {task.selectedFeatures.map(feature => (
                    <div
                      key={feature.datasetId}
                      className="bg-purple-50 p-4 rounded-lg"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <h4 className="text-sm font-medium text-purple-900">
                          {feature.datasetName}
                        </h4>
                        <span className="px-2 py-1 text-xs font-medium bg-purple-100 text-purple-800 rounded">
                          Features
                        </span>
                      </div>
                      <div>
                        <p className="text-xs text-purple-600 mb-1">
                          Selected Features:
                        </p>
                        <p className="text-sm text-purple-700">
                          {feature.featureColumns.join(', ')}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {task.selectedFeatures.length === 0 && (
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-3">
                  Feature Datasets
                </h3>
                <div className="text-center py-8 text-gray-500">
                  <svg
                    className="mx-auto h-12 w-12 text-gray-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
                    />
                  </svg>
                  <p className="mt-2">No feature datasets selected</p>
                </div>
              </div>
            )}
          </div>
        );

      case 'script':
        return (
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-3">
                Finalization Script
              </h3>
              <div className="bg-gray-50 border border-gray-200 rounded-lg">
                <div className="px-4 py-2 bg-gray-100 border-b border-gray-200 rounded-t-lg">
                  <span className="text-sm font-medium text-gray-700">
                    Python Script
                  </span>
                </div>
                <pre className="p-4 text-sm font-mono whitespace-pre-wrap overflow-auto max-h-96">
                  {task.script}
                </pre>
              </div>
            </div>
          </div>
        );

      case 'output':
        return (
          <div className="space-y-6">
            {/* Error Display */}
            {task.error && (
              <div>
                <h3 className="text-lg font-medium text-red-700 mb-3">
                  Execution Error
                </h3>
                <div className="bg-red-50 border border-red-200 rounded-lg">
                  <div className="px-4 py-2 bg-red-100 border-b border-red-200 rounded-t-lg">
                    <span className="text-sm font-medium text-red-700">
                      Error Output
                    </span>
                  </div>
                  <pre className="p-4 text-sm font-mono whitespace-pre-wrap text-red-800 overflow-auto max-h-96">
                    {task.error}
                  </pre>
                </div>
              </div>
            )}

            {/* Execution Output */}
            {task.executionOutput && (
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-3">
                  Execution Output
                </h3>
                <div className="bg-gray-900 border border-gray-700 rounded-lg">
                  <div className="px-4 py-2 bg-gray-800 border-b border-gray-700 rounded-t-lg">
                    <span className="text-sm font-medium text-gray-300">
                      Console Output
                    </span>
                  </div>
                  <pre className="p-4 text-sm font-mono whitespace-pre-wrap text-green-400 overflow-auto max-h-96">
                    {task.executionOutput}
                  </pre>
                </div>
              </div>
            )}

            {!task.error && !task.executionOutput && (
              <div className="text-center py-8 text-gray-500">
                <svg
                  className="mx-auto h-12 w-12 text-gray-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
                <p className="mt-2">No execution output available</p>
                <p className="text-sm">Execute the task to see output here</p>
              </div>
            )}
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="bg-white rounded-lg p-6 h-full flex flex-col">
      {/* Task Header */}
      <div className="mb-6 flex-shrink-0">
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{task.name}</h1>
            <p className="text-gray-600 mt-1">{task.description}</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex-shrink-0">
        <TaskTabs
          activeTab={activeTab}
          onTabChange={setActiveTab}
          showOutputTab={showOutputTab}
        />
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto">{renderTabContent()}</div>
    </div>
  );
};
