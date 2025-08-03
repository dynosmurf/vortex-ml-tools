import React from 'react';
import { RawDataset, InputColumnSpec } from '../UnifiedDatasetTaskManager';

interface InputsTabProps {
  inputDatasetId: number | null;
  baseDatasetId: number | null;
  expectedColumns: InputColumnSpec[];
  availableDatasets: RawDataset[];
  canEdit: boolean;
  onInputDatasetChange: (datasetId: number | null) => void;
  onBaseDatasetChange: (datasetId: number | null) => void;
  onAddExpectedColumn: () => void;
  onUpdateExpectedColumn: (index: number, field: keyof InputColumnSpec, value: string | boolean) => void;
  onRemoveExpectedColumn: (index: number) => void;
}

export const InputsTab: React.FC<InputsTabProps> = ({
  inputDatasetId,
  baseDatasetId,
  expectedColumns,
  availableDatasets,
  canEdit,
  onInputDatasetChange,
  onBaseDatasetChange,
  onAddExpectedColumn,
  onUpdateExpectedColumn,
  onRemoveExpectedColumn,
}) => {
  // Group datasets by name to prevent selecting multiple versions
  const datasetGroups = availableDatasets.reduce((groups, dataset) => {
    if (!groups[dataset.name]) {
      groups[dataset.name] = [];
    }
    groups[dataset.name].push(dataset);
    return groups;
  }, {} as Record<string, RawDataset[]>);

  // Get the latest version of each dataset
  const latestDatasets = Object.values(datasetGroups).map(versions => 
    versions.sort((a, b) => b.version - a.version)[0]
  );

  const selectedInputDataset = availableDatasets.find(d => d.id === inputDatasetId);
  const selectedBaseDataset = availableDatasets.find(d => d.id === baseDatasetId);

  const getDatasetSelectOptions = (excludeDatasetId?: number | null) => {
    return latestDatasets
      .filter(dataset => dataset.id !== excludeDatasetId)
      .map(dataset => ({
        value: dataset.id,
        label: `${dataset.name} (v${dataset.version})`,
        dataset
      }));
  };

  return (
    <div className="p-6 space-y-6">
      {/* Input Dataset Selection */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Input Dataset (Optional)
        </label>
        <select
          value={inputDatasetId || ''}
          onChange={(e) => onInputDatasetChange(e.target.value ? parseInt(e.target.value) : null)}
          disabled={!canEdit}
          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
        >
          <option value="">
            Select input dataset (optional)...
          </option>
          {getDatasetSelectOptions(baseDatasetId).map(option => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {selectedInputDataset && (
          <p className="mt-1 text-sm text-gray-500">
            {selectedInputDataset.description}
          </p>
        )}
        <p className="mt-1 text-sm text-gray-400">
          Optional: Select an existing dataset to use as input for this task
        </p>
      </div>

      {/* Base Dataset Selection */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Base Dataset (Optional)
        </label>
        <select
          value={baseDatasetId || ''}
          onChange={(e) => onBaseDatasetChange(e.target.value ? parseInt(e.target.value) : null)}
          disabled={!canEdit}
          className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
        >
          <option value="">Select base dataset (optional)...</option>
          {getDatasetSelectOptions(inputDatasetId).map(option => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {selectedBaseDataset && (
          <p className="mt-1 text-sm text-gray-500">
            {selectedBaseDataset.description}
          </p>
        )}
        <p className="mt-1 text-sm text-gray-400">
          Optional: Select a base dataset to use for reference or merging
        </p>
      </div>

      {/* Expected Columns */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <label className="block text-sm font-medium text-gray-700">
            Expected Columns
          </label>
          {canEdit && (
            <button
              type="button"
              onClick={onAddExpectedColumn}
              className="text-sm text-blue-600 hover:text-blue-700"
            >
              + Add Column
            </button>
          )}
        </div>
        <div className="space-y-3">
          {expectedColumns.map((column, index) => (
            <div key={index} className="flex items-center space-x-3 p-3 border border-gray-200 rounded-md">
              <div className="flex-1">
                <input
                  type="text"
                  placeholder="Column name"
                  value={column.name}
                  onChange={(e) => onUpdateExpectedColumn(index, 'name', e.target.value)}
                  disabled={!canEdit}
                  className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
                />
              </div>
              <div className="w-32">
                <select
                  value={column.type}
                  onChange={(e) => onUpdateExpectedColumn(index, 'type', e.target.value)}
                  disabled={!canEdit}
                  className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
                >
                  <option value="string">String</option>
                  <option value="number">Number</option>
                  <option value="boolean">Boolean</option>
                  <option value="date">Date</option>
                </select>
              </div>
              <div className="flex items-center">
                <label className="flex items-center text-sm">
                  <input
                    type="checkbox"
                    checked={column.required}
                    onChange={(e) => onUpdateExpectedColumn(index, 'required', e.target.checked)}
                    disabled={!canEdit}
                    className="mr-1"
                  />
                  Required
                </label>
              </div>
              <div className="flex-1">
                <input
                  type="text"
                  placeholder="Description (optional)"
                  value={column.description || ''}
                  onChange={(e) => onUpdateExpectedColumn(index, 'description', e.target.value)}
                  disabled={!canEdit}
                  className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
                />
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => onRemoveExpectedColumn(index)}
                  className="text-red-600 hover:text-red-700"
                >
                  ×
                </button>
              )}
            </div>
          ))}
          {expectedColumns.length === 0 && (
            <p className="text-sm text-gray-500 italic">
              No expected columns defined. Add columns to validate input data structure.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
