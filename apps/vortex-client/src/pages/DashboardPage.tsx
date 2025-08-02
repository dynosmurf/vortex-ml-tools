import { useState } from 'react';
import { PythonCodeEditor } from '../components/PythonCodeEditor';
import { DatasetManager } from '../components/DatasetManager';

export function DashboardPage() {
  const [activeTab, setActiveTab] = useState<'code' | 'datasets'>('datasets');

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Tab Navigation */}
      <div className="bg-white border-b border-gray-200">
        <div className="flex space-x-8 px-6">
          <button
            onClick={() => setActiveTab('datasets')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'datasets'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Dataset Manager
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
        {activeTab === 'datasets' && <DatasetManager />}
        {activeTab === 'code' && (
          <div className="h-full">
            <PythonCodeEditor />
          </div>
        )}
      </div>
    </div>
  );
}
