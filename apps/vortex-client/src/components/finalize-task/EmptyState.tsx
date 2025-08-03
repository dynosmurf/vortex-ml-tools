import React from 'react';

export const EmptyState: React.FC = () => {
  return (
    <div className="bg-white rounded-lg p-6 h-full flex items-center justify-center">
      <div className="text-center text-gray-500">
        <div className="text-6xl mb-4">⚡</div>
        <p className="text-lg">
          Select a finalize task from the sidebar or create a new one
        </p>
        <p className="text-sm text-gray-400 mt-2">
          Finalize tasks combine datasets and features into
          train/validation/test splits
        </p>
      </div>
    </div>
  );
};
