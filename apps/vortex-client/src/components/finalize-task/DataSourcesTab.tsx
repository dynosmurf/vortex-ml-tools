import React from 'react';

interface Dataset {
  id: number;
  name: string;
  description: string;
  sourceType: 'generation' | 'feature' | 'finalize';
  schema?: Record<string, string> | null;
  version: number;
}

interface SelectedFeature {
  datasetId: number;
  selectedColumns: string[];
}

interface DataSourcesTabProps {
  baseDatasetId: number | null;
  onBaseDatasetChange: (id: number) => void;
  selectedFeatures: SelectedFeature[];
  onFeaturesChange: (features: SelectedFeature[]) => void;
  availableDatasets: Dataset[];
  availableFeatureDatasets: Dataset[];
  canEdit: boolean;
  isCreateMode?: boolean;
}

export const DataSourcesTab: React.FC<DataSourcesTabProps> = ({
  baseDatasetId,
  onBaseDatasetChange,
  selectedFeatures,
  onFeaturesChange,
  availableDatasets,
  availableFeatureDatasets,
  canEdit,
  isCreateMode = false
}) => {
  const addFeatureDataset = (datasetId: number) => {
    if (!selectedFeatures.find(f => f.datasetId === datasetId)) {
      onFeaturesChange([
        ...selectedFeatures,
        { datasetId, selectedColumns: [] }
      ]);
    }
  };

  const removeFeatureDataset = (datasetId: number) => {
    onFeaturesChange(selectedFeatures.filter(f => f.datasetId !== datasetId));
  };

  const updateFeatureColumns = (datasetId: number, columns: string[]) => {
    onFeaturesChange(
      selectedFeatures.map(f =>
        f.datasetId === datasetId ? { ...f, selectedColumns: columns } : f
      )
    );
  };

  const getDatasetById = (id: number) => {
    return [...availableDatasets, ...availableFeatureDatasets].find(d => d.id === id);
  };

  return (
    <div className="space-y-6">
      {/* Base Dataset Selection */}
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Base Dataset</h3>
        <div className="space-y-3">
          <label className="block text-sm font-medium text-gray-700">
            Select the base dataset for your finalized dataset
          </label>
          <select
            value={baseDatasetId || ''}
            onChange={(e) => onBaseDatasetChange(parseInt(e.target.value))}
            disabled={!canEdit}
            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-50 disabled:text-gray-500"
          >
            <option value="">Select a base dataset</option>
            {availableDatasets.map((dataset) => (
              <option key={dataset.id} value={dataset.id}>
                {dataset.name} (v{dataset.version}) - {dataset.description}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Feature Datasets */}
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Feature Datasets</h3>
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Select feature datasets to include in your finalized dataset
          </p>
          
          {/* Add Feature Dataset */}
          {canEdit && (
            <div className="border border-gray-200 rounded-lg p-4">
              <h4 className="font-medium text-gray-900 mb-3">Add Feature Dataset</h4>
              <div className="space-y-3">
                {availableFeatureDatasets.map((dataset) => {
                  const isSelected = selectedFeatures.some(f => f.datasetId === dataset.id);
                  return (
                    <div key={dataset.id} className="flex items-center justify-between p-3 border border-gray-200 rounded-md">
                      <div>
                        <h5 className="font-medium text-gray-900">{dataset.name}</h5>
                        <p className="text-sm text-gray-600">{dataset.description}</p>
                        <p className="text-xs text-gray-500">Version {dataset.version}</p>
                      </div>
                      <button
                        onClick={() => isSelected ? removeFeatureDataset(dataset.id) : addFeatureDataset(dataset.id)}
                        className={`px-3 py-1 rounded-md text-sm font-medium ${
                          isSelected
                            ? 'bg-red-100 text-red-700 hover:bg-red-200'
                            : 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                        }`}
                      >
                        {isSelected ? 'Remove' : 'Add'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Selected Feature Datasets */}
          {selectedFeatures.length > 0 && (
            <div className="space-y-3">
              <h4 className="font-medium text-gray-900">Selected Feature Datasets</h4>
              {selectedFeatures.map((feature) => {
                const dataset = getDatasetById(feature.datasetId);
                if (!dataset) return null;
                
                return (
                  <div key={feature.datasetId} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <h5 className="font-medium text-gray-900">{dataset.name}</h5>
                        <p className="text-sm text-gray-600">{dataset.description}</p>
                      </div>
                      {canEdit && (
                        <button
                          onClick={() => removeFeatureDataset(feature.datasetId)}
                          className="text-red-600 hover:text-red-800 text-sm"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    
                    {/* Column Selection */}
                    {dataset.schema && (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Select columns to include:
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          {Object.keys(dataset.schema).map((column) => (
                            <label key={column} className="flex items-center">
                              <input
                                type="checkbox"
                                checked={feature.selectedColumns.includes(column)}
                                onChange={(e) => {
                                  const newColumns = e.target.checked
                                    ? [...feature.selectedColumns, column]
                                    : feature.selectedColumns.filter(c => c !== column);
                                  updateFeatureColumns(feature.datasetId, newColumns);
                                }}
                                disabled={!canEdit}
                                className="mr-2"
                              />
                              <span className="text-sm text-gray-700">
                                {column} ({dataset.schema![column]})
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
