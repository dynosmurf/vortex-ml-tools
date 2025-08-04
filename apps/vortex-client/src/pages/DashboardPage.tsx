import { useState } from 'react';
import DatasetManager from '../components/DatasetManager';
import TaskManagerPage from '../components/task-management/TaskManagerPage';
import FlowGraphPage from './FlowGraphPage';

export function DashboardPage() {
  const [activeTab, setActiveTab] = useState<
    | 'dataset-tasks'
    | 'datasets'
    | 'graph'
    | 'flow-graph'
  >('dataset-tasks');

  return (
    <div className="h-full bg-gray-50 flex flex-col">
      {/* Tab Navigation */}
      <div className="bg-white border-b border-gray-200 flex-shrink-0">
        <div className="flex space-x-8 px-6">
          
          <button
            onClick={() => setActiveTab('dataset-tasks')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'dataset-tasks'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Tasks
          </button>

          <button
            onClick={() => setActiveTab('datasets')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'datasets'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Datasets
          </button>

          <button
            onClick={() => setActiveTab('graph')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'graph'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Graph View
          </button>

          <button
            onClick={() => setActiveTab('flow-graph')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'flow-graph'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Flow Graph
          </button>

        </div>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-hidden">
        {activeTab === 'dataset-tasks' && <TaskManagerPage />}
        {activeTab === 'datasets' && <DatasetManager />}
        {activeTab === 'graph' && <GraphViewPage />}
        {activeTab === 'flow-graph' && <FlowGraphPage />}
      </div>
    </div>
  );
}
