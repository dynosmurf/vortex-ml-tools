import React from 'react';
import { FeatureTaskManager } from '../components/FeatureTaskManager';

export const FeatureEngineeringPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            Feature Engineering
          </h1>
          <p className="mt-2 text-gray-600">
            Create and manage feature engineering tasks that transform datasets
            into new features.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-3">
            <FeatureTaskManager />
          </div>
        </div>
      </div>
    </div>
  );
};
