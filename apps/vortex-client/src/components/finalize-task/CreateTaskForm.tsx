import React from 'react';
import { SelectedFeature } from './FinalizeTaskList';

interface Dataset {
  id: number;
  name: string;
  description: string;
  sourceType: 'generation' | 'feature' | 'finalize';
  schema?: Record<string, string> | null;
  version: number;
}

interface FormData {
  name: string;
  description: string;
  script: string;
  tags: string[];
  baseDatasetId: number;
  selectedFeatures: SelectedFeature[];
  rerunAutomatically: boolean;
}

interface CreateTaskFormProps {
  formData: FormData;
  tagInput: string;
  availableDatasets: Dataset[];
  availableFeatureDatasets: Dataset[];
  featureDatasetSchemas: Record<number, Record<string, string>>;
  onFormDataChange: (data: Partial<FormData>) => void;
  onTagInputChange: (value: string) => void;
  onAddTag: () => void;
  onRemoveTag: (tag: string) => void;
  onAddSelectedFeature: (datasetId: number) => Promise<void>;
  onRemoveSelectedFeature: (datasetId: number) => void;
  onUpdateFeatureColumns: (datasetId: number, columns: string[]) => void;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
}

export const CreateTaskForm: React.FC<CreateTaskFormProps> = ({
  formData,
  tagInput,
  availableDatasets,
  availableFeatureDatasets,
  featureDatasetSchemas,
  onFormDataChange,
  onTagInputChange,
  onAddTag,
  onRemoveTag,
  onAddSelectedFeature,
  onRemoveSelectedFeature,
  onUpdateFeatureColumns,
  onSubmit,
  onCancel,
}) => {
  return (
    <div className="bg-white rounded-lg p-6 h-full overflow-y-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900">
          Create Finalize Task
        </h1>
        <button
          onClick={onCancel}
          className="px-4 py-2 text-gray-600 border border-gray-300 rounded hover:bg-gray-50"
        >
          Cancel
        </button>
      </div>

      <form onSubmit={onSubmit} className="space-y-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Task Name
          </label>
          <input
            type="text"
            value={formData.name}
            onChange={e => onFormDataChange({ name: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Description
          </label>
          <textarea
            value={formData.description}
            onChange={e => onFormDataChange({ description: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
            rows={3}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Base Dataset
          </label>
          <select
            value={formData.baseDatasetId}
            onChange={e =>
              onFormDataChange({ baseDatasetId: parseInt(e.target.value) })
            }
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
            required
          >
            <option value="">Select base dataset...</option>
            {availableDatasets.map(dataset => (
              <option key={dataset.id} value={dataset.id}>
                {dataset.name} (v{dataset.version}) - {dataset.description}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Feature Datasets
          </label>
          <div className="space-y-3">
            <select
              onChange={async e => {
                const datasetId = parseInt(e.target.value);
                if (datasetId) {
                  await onAddSelectedFeature(datasetId);
                  e.target.value = '';
                }
              }}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
            >
              <option value="">Add feature dataset...</option>
              {availableFeatureDatasets
                .filter(
                  dataset =>
                    !formData.selectedFeatures.some(
                      f => f.datasetId === dataset.id
                    )
                )
                .map(dataset => (
                  <option key={dataset.id} value={dataset.id}>
                    {dataset.name} (v{dataset.version}) - {dataset.description}
                  </option>
                ))}
            </select>

            {formData.selectedFeatures.map(feature => {
              const availableColumns = Object.keys(
                featureDatasetSchemas[feature.datasetId] || {}
              );

              return (
                <div
                  key={feature.datasetId}
                  className="border border-gray-200 rounded p-3"
                >
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-medium">{feature.datasetName}</span>
                    <button
                      type="button"
                      onClick={() => onRemoveSelectedFeature(feature.datasetId)}
                      className="text-red-600 hover:text-red-800"
                    >
                      Remove
                    </button>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Select Features ({feature.featureColumns.length} of{' '}
                      {availableColumns.length} selected)
                    </label>
                    <div className="max-h-32 overflow-y-auto border border-gray-200 rounded p-2">
                      {availableColumns.map(column => (
                        <label
                          key={column}
                          className="flex items-center space-x-2 text-sm"
                        >
                          <input
                            type="checkbox"
                            checked={feature.featureColumns.includes(column)}
                            onChange={e => {
                              const newColumns = e.target.checked
                                ? [...feature.featureColumns, column]
                                : feature.featureColumns.filter(
                                    c => c !== column
                                  );
                              onUpdateFeatureColumns(
                                feature.datasetId,
                                newColumns
                              );
                            }}
                          />
                          <span>{column}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Tags
          </label>
          <div className="flex gap-2 mb-2">
            <input
              type="text"
              value={tagInput}
              onChange={e => onTagInputChange(e.target.value)}
              onKeyPress={e =>
                e.key === 'Enter' && (e.preventDefault(), onAddTag())
              }
              className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500"
              placeholder="Add tag..."
            />
            <button
              type="button"
              onClick={onAddTag}
              className="px-3 py-2 bg-gray-500 text-white rounded hover:bg-gray-600"
            >
              Add
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {formData.tags.map(tag => (
              <span
                key={tag}
                className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm flex items-center gap-2"
              >
                {tag}
                <button
                  type="button"
                  onClick={() => onRemoveTag(tag)}
                  className="text-green-600 hover:text-green-800"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Finalization Script
          </label>
          <textarea
            value={formData.script}
            onChange={e => onFormDataChange({ script: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-green-500 font-mono text-sm"
            rows={15}
            placeholder="Enter your Python script here..."
          />
        </div>

        <div className="flex items-center">
          <input
            type="checkbox"
            id="rerunAutomatically"
            checked={formData.rerunAutomatically}
            onChange={e =>
              onFormDataChange({ rerunAutomatically: e.target.checked })
            }
            className="mr-2"
          />
          <label htmlFor="rerunAutomatically" className="text-sm text-gray-700">
            Automatically re-run when input datasets are updated
          </label>
        </div>

        <button
          type="submit"
          className="w-full py-2 bg-green-500 text-white rounded hover:bg-green-600"
        >
          Create Finalize Task
        </button>
      </form>
    </div>
  );
};
