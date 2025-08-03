import React from 'react';
import { InputColumnSpec, RawDataset } from '../FeatureTaskManager';

interface FormData {
  name: string;
  description: string;
  script: string;
  tags: string[];
  inputDatasetId: number;
  expectedColumns: InputColumnSpec[];
  rerunAutomatically: boolean;
}

interface InputsTabProps {
  formData: FormData;
  onFormDataChange: (data: Partial<FormData>) => void;
  availableDatasets: RawDataset[];
  canEdit: boolean;
  newColumn: InputColumnSpec;
  onNewColumnChange: (column: Partial<InputColumnSpec>) => void;
  onAddColumn: () => void;
  onRemoveColumn: (columnName: string) => void;
}

export const InputsTab: React.FC<InputsTabProps> = ({
  formData,
  onFormDataChange,
  availableDatasets,
  canEdit,
  newColumn,
  onNewColumnChange,
  onAddColumn,
  onRemoveColumn,
}) => {
  return (
    <div className="space-y-6">
      {/* Input Dataset Selection */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Input Dataset
        </label>
        <select
          value={formData.inputDatasetId}
          onChange={e =>
            onFormDataChange({ inputDatasetId: parseInt(e.target.value) })
          }
          disabled={!canEdit}
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
        >
          <option value={0}>Select input dataset</option>
          {availableDatasets.map(dataset => (
            <option key={dataset.id} value={dataset.id}>
              {dataset.name} (v{dataset.version}) - {dataset.description}
            </option>
          ))}
        </select>
      </div>

      {/* Expected Columns */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Expected Input Columns
        </label>

        {/* Add new column */}
        {canEdit && (
          <div className="mb-3 p-3 border border-gray-200 rounded-md bg-gray-50">
            <div className="grid grid-cols-4 gap-2 mb-2">
              <input
                type="text"
                value={newColumn.name}
                onChange={e => onNewColumnChange({ name: e.target.value })}
                placeholder="Column name"
                className="px-2 py-1 border border-gray-300 rounded text-sm"
              />
              <select
                value={newColumn.type}
                onChange={e =>
                  onNewColumnChange({
                    type: e.target.value as
                      | 'string'
                      | 'number'
                      | 'boolean'
                      | 'date',
                  })
                }
                className="px-2 py-1 border border-gray-300 rounded text-sm"
              >
                <option value="string">String</option>
                <option value="number">Number</option>
                <option value="boolean">Boolean</option>
                <option value="date">Date</option>
              </select>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={newColumn.required}
                  onChange={e =>
                    onNewColumnChange({ required: e.target.checked })
                  }
                  className="mr-1"
                />
                <span className="text-sm">Required</span>
              </label>
              <button
                onClick={onAddColumn}
                className="px-2 py-1 bg-blue-500 text-white rounded text-sm hover:bg-blue-600"
              >
                Add
              </button>
            </div>
            <input
              type="text"
              value={newColumn.description || ''}
              onChange={e => onNewColumnChange({ description: e.target.value })}
              placeholder="Column description (optional)"
              className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
            />
          </div>
        )}

        {/* Column list */}
        <div className="space-y-2">
          {formData.expectedColumns.map((column, index) => (
            <div
              key={index}
              className="flex items-center justify-between p-2 border border-gray-200 rounded"
            >
              <div className="flex-1">
                <div className="flex items-center space-x-2">
                  <span className="font-medium">{column.name}</span>
                  <span className="px-2 py-1 text-xs bg-gray-100 rounded">
                    {column.type}
                  </span>
                  {column.required && (
                    <span className="px-2 py-1 text-xs bg-red-100 text-red-800 rounded">
                      Required
                    </span>
                  )}
                </div>
                {column.description && (
                  <p className="text-sm text-gray-600 mt-1">
                    {column.description}
                  </p>
                )}
              </div>
              {canEdit && (
                <button
                  onClick={() => onRemoveColumn(column.name)}
                  className="text-red-500 hover:text-red-700"
                >
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Auto-rerun setting */}
      <div>
        <label className="flex items-center">
          <input
            type="checkbox"
            checked={formData.rerunAutomatically}
            onChange={e =>
              onFormDataChange({ rerunAutomatically: e.target.checked })
            }
            disabled={!canEdit}
            className="mr-2"
          />
          <span className="text-sm font-medium text-gray-700">
            Automatically re-run when input dataset is updated
          </span>
        </label>
      </div>
    </div>
  );
};
