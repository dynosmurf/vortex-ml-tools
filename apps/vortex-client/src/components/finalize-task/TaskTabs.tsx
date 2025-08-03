import React from 'react';

interface TaskTabsProps {
  activeTab: 'details' | 'data-sources' | 'script' | 'output';
  onTabChange: (tab: 'details' | 'data-sources' | 'script' | 'output') => void;
  showOutputTab?: boolean;
  isExecuting?: boolean;
}

export const TaskTabs: React.FC<TaskTabsProps> = ({
  activeTab,
  onTabChange,
  showOutputTab = false,
  isExecuting = false,
}) => {
  return (
    <div className="border-b border-gray-200 mb-6">
      <nav className="-mb-px flex space-x-8">
        <button
          onClick={() => onTabChange('details')}
          className={`py-2 px-1 border-b-2 font-medium text-sm ${
            activeTab === 'details'
              ? 'border-blue-500 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          }`}
        >
          Task Details
        </button>
        <button
          onClick={() => onTabChange('data-sources')}
          className={`py-2 px-1 border-b-2 font-medium text-sm ${
            activeTab === 'data-sources'
              ? 'border-blue-500 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          }`}
        >
          Data Sources
        </button>
        <button
          onClick={() => onTabChange('script')}
          className={`py-2 px-1 border-b-2 font-medium text-sm ${
            activeTab === 'script'
              ? 'border-blue-500 text-blue-600'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
          }`}
        >
          Python Script
        </button>
        {showOutputTab && (
          <button
            onClick={() => onTabChange('output')}
            className={`py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'output'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <div className="flex items-center space-x-2">
              <span>Output</span>
              {isExecuting && (
                <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-current"></div>
              )}
            </div>
          </button>
        )}
      </nav>
    </div>
  );
};
