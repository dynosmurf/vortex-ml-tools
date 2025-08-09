import React from 'react';
import { Visualization } from '../../types/shared';

interface VisualizationCardProps {
  visualization: Visualization;
  isSelected: boolean;
  onClick: () => void;
}

const VisualizationCard: React.FC<VisualizationCardProps> = ({
  visualization,
  isSelected,
  onClick,
}) => {
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'executing':
        return 'bg-yellow-100 text-yellow-800';
      case 'error':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getBorderColor = () => {
    return 'border-l-purple-500'; // Purple border for visualizations
  };

  const formatDate = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  };

  return (
    <div
      onClick={onClick}
      className={`p-3 border-l-4 border-r border-t border-b rounded-r cursor-pointer transition-all ${getBorderColor()} ${
        isSelected
          ? 'border-blue-500 bg-blue-50 shadow-sm'
          : 'border-gray-200 hover:border-gray-300 hover:shadow-sm'
      }`}
    >
      {/* Header */}
      <div className="flex justify-between items-start mb-2">
        <div className="flex-1">
          <div className="flex items-center space-x-2 mb-2">
            <div className="font-medium text-gray-900">
              {visualization.name}
              {visualization.version && <span className="text-gray-500">.v{visualization.version}</span>}
            </div>
          </div>

          {/* Status and Tags on the same line */}
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`px-2 py-1 text-xs rounded ${getStatusColor(visualization.status)}`}
            >
              {visualization.status}
            </span>

            {/* Tags */}
            {visualization.tags && visualization.tags.length > 0 && (
              <>
                {visualization.tags.slice(0, 3).map(tag => (
                  <span
                    key={tag}
                    className="px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded"
                  >
                    {tag}
                  </span>
                ))}
                {visualization.tags.length > 3 && (
                  <span className="text-xs text-gray-500">
                    +{visualization.tags.length - 3} more
                  </span>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Footer with metadata */}
      <div className="flex justify-between items-center text-xs text-gray-500">
        <div className="flex items-center space-x-2">
          {visualization.frozenFromTaskId && (
            <span className="text-purple-600 font-medium">↻ derived</span>
          )}
        </div>
        <div className="flex w-full items-center justify-between">
          <div className="text-xs text-gray-500 mr-2">
            {formatDate(new Date(visualization.createdAt))}
          </div>
          {visualization.inputDatasets && visualization.inputDatasets.length > 0 && (
            <span className="text-blue-600 font-medium">
              📊 {visualization.inputDatasets.length} dataset{visualization.inputDatasets.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default VisualizationCard;
