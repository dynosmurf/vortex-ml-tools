import React from 'react';
import { DatasetManager } from '../components/DatasetManager';

export const DatasetPage: React.FC = () => {
  return (
    <div className="h-screen flex flex-col">
      <header className="bg-white shadow-sm border-b border-gray-200 p-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Dataset Management</h1>
          <div className="text-sm text-gray-500">
            Create and manage raw datasets for your ML projects
          </div>
        </div>
      </header>
      
      <main className="flex-1 overflow-hidden">
        <DatasetManager />
      </main>
    </div>
  );
};
