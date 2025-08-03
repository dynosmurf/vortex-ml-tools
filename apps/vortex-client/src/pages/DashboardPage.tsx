import { useState } from 'react';
import { DatasetTaskManager } from '../components/DatasetTaskManager';
import DatasetManager from '../components/DatasetManager';
import { FeatureTaskManager } from '../components/FeatureTaskManager';
import { FeatureDatasetViewer } from '../components/FeatureDatasetViewer';
import { FinalizeTaskManager } from '../components/FinalizeTaskManager';
import { FinalizedDatasetViewer } from '../components/FinalizedDatasetViewer';

export function DashboardPage() {
  const [activeTab, setActiveTab] = useState<
    | 'tasks'
    | 'datasets'
    | 'features'
    | 'generated-features'
    | 'finalize'
    | 'finalized-datasets'
  >('tasks');

  return (
    <div className="h-full bg-gray-50 flex flex-col">
      {/* Tab Navigation */}
      <div className="bg-white border-b border-gray-200 flex-shrink-0">
        <div className="flex space-x-8 px-6">
          <button
            onClick={() => setActiveTab('tasks')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'tasks'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Generation Tasks
          </button>
          <button
            onClick={() => setActiveTab('datasets')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'datasets'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Generated Datasets
          </button>
          <button
            onClick={() => setActiveTab('features')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'features'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Feature Engineering
          </button>
          <button
            onClick={() => setActiveTab('generated-features')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'generated-features'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Generated Features
          </button>
          <button
            onClick={() => setActiveTab('finalize')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'finalize'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Dataset Finalization
          </button>
          <button
            onClick={() => setActiveTab('finalized-datasets')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'finalized-datasets'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Finalized Datasets
          </button>
        </div>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-hidden">
        {activeTab === 'tasks' && <DatasetTaskManager />}
        {activeTab === 'datasets' && <DatasetManager />}
        {activeTab === 'features' && <FeatureTaskManager />}
        {activeTab === 'generated-features' && <FeatureDatasetViewer />}
        {activeTab === 'finalize' && <FinalizeTaskManager />}
        {activeTab === 'finalized-datasets' && <FinalizedDatasetViewer />}
      </div>
    </div>
  );
}
