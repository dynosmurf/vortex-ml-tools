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

// Interface for dataset selection in InputsTab
export interface DatasetSelectionCardProps {
  name: string;
  description?: string;
  version: number;
  format?: string | null;
  sourceTask?: {
    name: string;
    version: number;
  } | null;
  isSelected?: boolean;
  canEdit?: boolean;
  onClick?: () => void;
  className?: string;
  availableVersions?: number;
}

// Interface for selected dataset display
export interface SelectedDatasetCardProps {
  name: string;
  description?: string;
  version: number;
  format?: string | null;
  createdAt: Date;
  sourceTask?: {
    name: string;
    version: number;
  } | null;
  schemaColumns?: string[];
  canEdit?: boolean;
  onChangeDataset?: () => void;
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
      data-testid="dataset-item"
      className={`p-3 border-l-4 border-r border-t border-b rounded-r cursor-pointer transition-all ${getBorderColor()} ${
        isSelected
          ? 'border-blue-500 bg-blue-50 shadow-sm'
          : 'border-gray-200 hover:border-gray-300 hover:shadow-sm'
      }`}
    >
      {/* Header */}
      <div className="flex justify-between items-start mb-2">
        <div className="flex items-center space-x-2">
          <div className="flex-1">
            <div className="font-medium text-gray-900">
              {name}{version ? `.v${version}` : ''}
            </div>
          </div>
        </div>
        <div className="flex flex-col items-end space-y-1">
          <span
            className={`px-2 py-1 text-xs rounded ${getStatusBadge(status)}`}
          >
            {status}
          </span>
        </div>
      </div>

      {/* Source Task Info */}
      <div className="text-xs text-gray-600 mb-2">
        {sourceTaskName ? (
          <>source task: {sourceTaskName}.v{sourceTaskVersion || '?'}</>
        ) : (
          <>System dataset</>
        )}
      </div>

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
        <div>{formatDate(createdAt)}</div>
        <div className="flex items-center space-x-2">
          {fileSize && <span>{formatFileSize(fileSize)}</span>}
        </div>
      </div>
    </div>
  );
};

// Component for dataset selection in InputsTab
export const DatasetSelectionCard: React.FC<DatasetSelectionCardProps> = ({
  name,
  description,
  version,
  format,
  sourceTask,
  isSelected = false,
  canEdit = true,
  onClick,
  className = '',
  availableVersions,
}) => {
  const handleClick = () => {
    if (canEdit && onClick) {
      onClick();
    }
  };

  const baseClasses = `p-4 border-2 rounded-lg cursor-pointer transition-colors`;
  const stateClasses = isSelected
    ? 'border-blue-500 bg-blue-50'
    : canEdit
    ? 'border-gray-200 hover:border-blue-300 hover:bg-blue-50'
    : 'border-gray-100 bg-gray-50 cursor-not-allowed';

  return (
    <div
      onClick={handleClick}
      className={`${baseClasses} ${stateClasses} ${className}`}
    >
      <div className="font-medium text-gray-900 truncate">{name}.v{version}</div>
      <div className="text-sm text-gray-500 mt-1">
        {format}
      </div>
      {description && (
        <div className="text-xs text-gray-400 mt-1 truncate">
          {description}
        </div>
      )}
      <div className="text-xs text-blue-600 mt-1 truncate">
        {sourceTask ? (
          <>Created by: {sourceTask.name}.v{sourceTask.version}</>
        ) : (
          <>System dataset</>
        )}
      </div>
      {typeof availableVersions === 'number' && availableVersions > 1 && (
        <div className="text-xs text-gray-500 mt-1">
          {availableVersions} versions available
        </div>
      )}
    </div>
  );
};

// Component for displaying selected dataset in InputsTab
export const SelectedDatasetCard: React.FC<SelectedDatasetCardProps> = ({
  name,
  description,
  version,
  format,
  createdAt,
  sourceTask,
  schemaColumns = [],
  canEdit = true,
  onChangeDataset,
}) => {
  const formatDate = (date: Date) => {
    return date.toLocaleDateString();
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="block text-sm font-medium text-gray-700">
          Selected Dataset
        </label>
        {canEdit && onChangeDataset && (
          <button
            onClick={onChangeDataset}
            className="text-sm text-blue-600 hover:text-blue-800"
          >
            Change Dataset
          </button>
        )}
      </div>
      <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <h5 className="font-medium text-blue-900">{name}.v{version}</h5>
            {description && (
              <p className="text-sm text-blue-700 mt-1">{description}</p>
            )}
            <div className="flex items-center space-x-4 mt-2 text-sm text-blue-600">
              <span>{format}</span>
              <span>{formatDate(createdAt)}</span>
            </div>
            <p className="text-sm text-blue-600 mt-1">
              {sourceTask ? (
                <>Created by: {sourceTask.name}.v{sourceTask.version}</>
              ) : (
                <>System dataset</>
              )}
            </p>
            {schemaColumns.length > 0 && (
              <div className="mt-2">
                <span className="text-sm font-medium text-blue-800">Columns: </span>
                <span className="text-sm text-blue-700">{schemaColumns.join(', ')}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
