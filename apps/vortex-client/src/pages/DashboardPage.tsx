import { useState } from 'react';
import { PythonCodeEditor } from '../components/PythonCodeEditor';
import { DatasetTaskManager } from '../components/DatasetTaskManager';
import { RawDatasetViewer } from '../components/RawDatasetViewer';

export function DashboardPage() {
  const [activeTab, setActiveTab] = useState<'tasks' | 'datasets' | 'code'>('tasks');

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Tab Navigation */}
      <div className="bg-white border-b border-gray-200">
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
            onClick={() => setActiveTab('code')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'code'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Python Code Editor
          </button>
        </div>
      </div>

      {/* Tab Content */}
      <div className="h-[calc(100vh-4rem)]">
        {activeTab === 'tasks' && <DatasetTaskManager />}
        {activeTab === 'datasets' && <RawDatasetViewer />}
        {activeTab === 'code' && (
          <div className="h-full">
            <PythonCodeEditor />
          </div>
        )}
      </div>
    </div>
  );
}
