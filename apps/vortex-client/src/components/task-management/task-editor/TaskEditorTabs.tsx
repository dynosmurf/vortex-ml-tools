import React from 'react';
import { TaskTabType, Task } from '../../../types/shared';

interface TaskTabsProps {
  activeTab: TaskTabType;
  onTabChange: (tab: TaskTabType) => void;
  task?: Task | null;
}

export const TaskEditorTabs: React.FC<TaskTabsProps> = ({
  activeTab,
  onTabChange,
  task,
}) => {
  const isViz = task?.type === 'viz';
  const hasInputDatasets = task?.inputDatasets && task.inputDatasets.length > 0;
  const hasCompletedViz = task?.status === 'completed' && isViz;
  
  const tabs: { id: TaskTabType; label: string; showWarning?: boolean }[] = [
    { id: 'details', label: 'Details' },
    { id: 'inputs', label: 'Inputs', showWarning: isViz && !hasInputDatasets },
    { id: 'script', label: 'Python Script' },
    ...(isViz 
      ? [{ id: 'view' as TaskTabType, label: 'Visualization', showWarning: !hasCompletedViz }]
      : [{ id: 'runs' as TaskTabType, label: 'Execution History' }]
    ),
  ];

  return (
    <div className="border-b border-gray-200">
      <nav className="-mb-px flex space-x-8 px-6">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            data-testid={`${tab.id}-tab`}
            onClick={() => onTabChange(tab.id)}
            className={`py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap flex items-center space-x-2 ${
              activeTab === tab.id
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <span>{tab.label}</span>
            {tab.showWarning && (
              <svg 
                className="h-4 w-4 text-amber-500" 
                fill="currentColor" 
                viewBox="0 0 20 20"
              >
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
            )}
          </button>
        ))}
      </nav>
    </div>
  );
};
