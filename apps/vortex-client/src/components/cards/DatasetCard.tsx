import React from 'react';

export interface DatasetCardProps {
  id: number;
  name: string;
  status: string;
  version?: number;
  tags?: string[];
  isSelected?: boolean;
  fileSize?: number | null;
  createdAt: Date;
  sourceTaskName?: string;
  sourceTaskVersion?: number;
  datasetType: 'raw' | 'feature' | 'finalized' | 'python-script';
  datasetSubtype?: 'train' | 'validation' | 'test';
  onClick: (id: number) => void;
}

export const DatasetCard: React.FC<DatasetCardProps> = ({
  id,
  name,
  status,
  version,
  tags,
  isSelected = false,
  fileSize,
  createdAt,
  sourceTaskName,
  sourceTaskVersion,
  datasetType,
  datasetSubtype,
  onClick,
}) => {
  const getBorderColor = () => {
    if (datasetSubtype) {
      switch (datasetSubtype) {
        case 'train':
          return 'border-l-blue-500';
        case 'validation':
          return 'border-l-yellow-500';
        case 'test':
          return 'border-l-green-500';
        default:
          return 'border-l-gray-400';
      }
    }

    switch (datasetType) {
      case 'raw':
        return 'border-l-blue-500';
      case 'feature':
        return 'border-l-purple-500';
      case 'finalized':
        return 'border-l-green-500';
      case 'python-script':
        return 'border-l-orange-500';
      default:
        return 'border-l-gray-400';
    }
  };

  const getTypeIcon = () => {
    if (datasetSubtype) {
      switch (datasetSubtype) {
        case 'train':
          return '🎯';
        case 'validation':
          return '🔍';
        case 'test':
          return '✅';
        default:
          return '📊';
      }
    }

    switch (datasetType) {
      case 'raw':
        return '📊';
      case 'feature':
        return '⚙️';
      case 'finalized':
        return '📦';
      case 'python-script':
        return '🐍';
      default:
        return '📄';
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'error':
        return 'bg-red-100 text-red-800';
      case 'running':
        return 'bg-yellow-100 text-yellow-800';
      case 'stopped':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatFileSize = (bytes?: number | null) => {
    if (!bytes) return '';
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    if (bytes === 0) return '0 Bytes';
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return Math.round((bytes / Math.pow(1024, i)) * 100) / 100 + ' ' + sizes[i];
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
      onClick={() => onClick(id)}
      className={`p-3 border-l-4 border-r border-t border-b rounded-r cursor-pointer transition-all ${getBorderColor()} ${
        isSelected
          ? 'border-blue-500 bg-blue-50 shadow-sm'
          : 'border-gray-200 hover:border-gray-300 hover:shadow-sm'
      }`}
    >
      {/* Header */}
      <div className="flex justify-between items-start mb-2">
        <div className="flex items-center space-x-2">
          <span className="text-sm">{getTypeIcon()}</span>
          <div className="font-medium text-gray-900">{name}</div>
        </div>
        <div className="flex items-center space-x-2">
          {version && (
            <span className="px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded">
              v{version}
            </span>
          )}
          <span
            className={`px-2 py-1 text-xs rounded ${getStatusBadge(status)}`}
          >
            {status}
          </span>
        </div>
      </div>

      {/* Source Task Info */}
      {sourceTaskName && (
        <div className="text-xs text-gray-500 mb-2">
          From: {sourceTaskName}{' '}
          {sourceTaskVersion && `(v${sourceTaskVersion})`}
        </div>
      )}

      {/* Tags */}
      {tags && tags.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-2">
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
        </div>
      )}

      {/* Metadata */}
      <div className="flex items-center justify-between text-xs text-gray-500">
        <div className="flex items-center space-x-2">
          {fileSize && <span>{formatFileSize(fileSize)}</span>}
        </div>
        <div>{formatDate(createdAt)}</div>
      </div>
    </div>
  );
};
