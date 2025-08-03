import React from 'react';

export interface TaskCardProps {
  id: number;
  name: string;
  status: string;
  version?: number;
  tags?: string[];
  isSelected?: boolean;
  isDerived?: boolean;
  datasetCount?: number;
  executionTime?: number;
  createdAt: Date | string;
  taskType: 'generation' | 'feature' | 'finalize';
  onClick: (id: number) => void;
  getStatusBadge?: (status: string) => string;
}

export const TaskCard: React.FC<TaskCardProps> = ({
  id,
  name,
  status,
  version,
  tags,
  isSelected = false,
  isDerived = false,
  datasetCount,
  executionTime,
  createdAt,
  taskType,
  onClick,
  getStatusBadge,
}) => {
  const getBorderColor = () => {
    switch (taskType) {
      case 'generation':
        return 'border-l-blue-500';
      case 'feature':
        return 'border-l-purple-500';
      case 'finalize':
        return 'border-l-green-500';
      default:
        return 'border-l-gray-400';
    }
  };

  const getTypeIcon = () => {
    switch (taskType) {
      case 'generation':
        return '🔧';
      case 'feature':
        return '⚙️';
      case 'finalize':
        return '📦';
      default:
        return '📋';
    }
  };

  const defaultStatusBadge = (status: string) => {
    switch (status) {
      case 'draft':
        return 'bg-gray-100 text-gray-800';
      case 'executing':
        return 'bg-yellow-100 text-yellow-800';
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'error':
        return 'bg-red-100 text-red-800';
      case 'frozen':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatExecutionTime = (time?: number) => {
    if (!time) return '';
    return `${time.toFixed(2)}s`;
  };

  const formatDate = (date: Date | string) => {
    const dateObj = typeof date === 'string' ? new Date(date) : date;
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, '0');
    const day = String(dateObj.getDate()).padStart(2, '0');
    const hours = String(dateObj.getHours()).padStart(2, '0');
    const minutes = String(dateObj.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  };

  return (
    <div
      onClick={() => onClick(id)}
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
            <span className="text-sm">{getTypeIcon()}</span>
            <div className="font-medium text-gray-900">
              {name}
              {version && <span className="text-gray-500">.v{version}</span>}
            </div>
          </div>

          {/* Status and Tags on the same line */}
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`px-2 py-1 text-xs rounded ${getStatusBadge ? getStatusBadge(status) : defaultStatusBadge(status)}`}
            >
              {status}
            </span>

            {/* Tags */}
            {tags && tags.length > 0 && (
              <>
                {tags.slice(0, 3).map(tag => (
                  <span
                    key={tag}
                    className="px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded"
                  >
                    {tag}
                  </span>
                ))}
                {tags.length > 3 && (
                  <span className="text-xs text-gray-500">
                    +{tags.length - 3} more
                  </span>
                )}
              </>
            )}
          </div>
        </div>

        {/* Creation Date in top right */}
        <div className="text-xs text-gray-500 ml-2">
          {formatDate(createdAt)}
        </div>
      </div>

      {/* Version and Metadata */}
      <div className="flex justify-between items-center text-xs text-gray-500">
        <div className="flex items-center space-x-2">
          {isDerived && (
            <span className="text-purple-600 font-medium">↻ derived</span>
          )}
        </div>
        <div className="flex items-center space-x-2">
          {datasetCount !== undefined && datasetCount > 0 && (
            <span className="text-green-600 font-medium">
              {datasetCount} dataset(s)
            </span>
          )}
          {executionTime && <span>{formatExecutionTime(executionTime)}</span>}
        </div>
      </div>
    </div>
  );
};
