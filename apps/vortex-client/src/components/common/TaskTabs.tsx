import React from 'react';

export type TabType = 'details' | 'inputs' | 'data-sources' | 'script' | 'output';

interface Tab {
  id: TabType;
  label: string;
}

interface TaskTabsProps {
  activeTab: TabType;
  onTabChange: (tab: TabType) => void;
  availableTabs: TabType[];
  isExecuting?: boolean;
  customLabels?: Partial<Record<TabType, string>>;
}

export const TaskTabs: React.FC<TaskTabsProps> = ({
  activeTab,
  onTabChange,
  availableTabs,
  isExecuting = false,
  customLabels = {},
}) => {
  const defaultLabels: Record<TabType, string> = {
    details: 'Task Details',
    inputs: 'Inputs',
    'data-sources': 'Data Sources',
    script: 'Python Script',
    output: 'Output',
  };

  const tabs: Tab[] = availableTabs.map(tabId => ({
    id: tabId,
    label: customLabels[tabId] || defaultLabels[tabId],
  }));

  return (
    <div className="border-b border-gray-200 bg-white">
      <nav className="flex space-x-8 px-6" aria-label="Tabs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            className={`py-4 px-1 border-b-2 font-medium text-sm whitespace-nowrap flex items-center ${
              activeTab === tab.id
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            {tab.label}
            {tab.id === 'output' && isExecuting && (
              <div className="ml-2 flex items-center">
                <svg className="animate-spin h-4 w-4 text-blue-500" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              </div>
            )}
          </button>
        ))}
      </nav>
    </div>
  );
};
