import React, { useState, useEffect } from 'react';
import { DatasetSelectionCard, SelectedDatasetCard } from './DatasetCard.tsx';
import { trpc } from '../../api.ts';


export interface InputColumnSpec {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'date';
  required: boolean;
  description?: string;
}

export interface InputDatasetDependency {
  datasetId: number;
  version?: number;
  requiredColumns?: InputColumnSpec[];
}

interface RawDatasetOption {
  id: number;
  name: string;
  description: string;
  version: number;
  schema?: Record<string, unknown> | null;
  format?: string | null;
  sourceTaskId: number;
  sourceTask?: {
    id: number;
    name: string;
    version: number;
  };
  createdAt: Date;
}

interface InputsFormProps {
  inputDatasets: InputDatasetDependency[];
  canEdit: boolean;
  onInputDatasetsChange: (datasets: InputDatasetDependency[]) => void;
  currentTaskId?: number; // To prevent recursive dependencies, if rendered in visualization context will be undefined
}

export const InputsForm: React.FC<InputsFormProps> = ({
  inputDatasets,
  canEdit,
  onInputDatasetsChange,
  currentTaskId,
}) => {
  const [availableDatasets, setAvailableDatasets] = useState<RawDatasetOption[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [showAddPanel, setShowAddPanel] = useState(false);
  const [selectedDatasetForAdd, setSelectedDatasetForAdd] = useState<string>('');
  const [selectedVersionForAdd, setSelectedVersionForAdd] = useState<string>('latest');

  // Load available datasets
  useEffect(() => {
    const loadAvailableDatasets = async () => {
      try {
        setIsLoading(true);
        const datasets = await trpc.rawDatasetService.list.query();
        
        // Filter out datasets created by the current task to prevent recursive dependencies
        const filteredDatasets = datasets.filter(d => {
          if (!currentTaskId) return true;
          return d.sourceTaskId !== currentTaskId;
        });
        
        // Log if datasets were filtered for debugging
        if (currentTaskId && datasets.length > filteredDatasets.length) {
          const filteredCount = datasets.length - filteredDatasets.length;
          console.log(`Filtered out ${filteredCount} dataset(s) created by current task to prevent recursive dependencies`);
        }
        
        setAvailableDatasets(filteredDatasets.map(d => ({
          id: d.id,
          name: d.name,
          description: d.description,
          version: d.version,
          schema: d.schema,
          format: d.format,
          sourceTaskId: d.sourceTaskId,
          sourceTask: d.sourceTask,
          createdAt: d.createdAt
        })));
      } catch (error) {
        console.error('Failed to load available datasets:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadAvailableDatasets();
  }, [currentTaskId]);

  const addInputDataset = () => {
    setShowAddPanel(true);
    setSelectedDatasetForAdd('');
    setSelectedVersionForAdd('latest');
  };

  const cancelAddDataset = () => {
    setShowAddPanel(false);
    setSelectedDatasetForAdd('');
    setSelectedVersionForAdd('latest');
  };

  const confirmAddDataset = () => {
    if (!selectedDatasetForAdd) return;
    
    const [, datasetName] = selectedDatasetForAdd.split(' - ');
    const datasetsByName = getDatasetsByName();
    const datasetVersions = datasetsByName[datasetName] || [];
    
    let selectedDataset: RawDatasetOption;
    if (selectedVersionForAdd === 'latest') {
      selectedDataset = datasetVersions[0]; // Latest version
    } else {
      selectedDataset = datasetVersions.find(d => d.version.toString() === selectedVersionForAdd)!;
    }
    
    const newInput: InputDatasetDependency = {
      datasetId: selectedDataset.id,
      version: selectedVersionForAdd === 'latest' ? undefined : selectedDataset.version,
      requiredColumns: []
    };
    
    onInputDatasetsChange([...inputDatasets, newInput]);
    setShowAddPanel(false);
    setSelectedDatasetForAdd('');
    setSelectedVersionForAdd('latest');
  };

  // Get dataset options formatted as "task.version - dataset.version"
  const getDatasetOptions = (): { value: string; label: string; dataset: RawDatasetOption }[] => {
    const datasetsByName = getDatasetsByName();
    const options: { value: string; label: string; dataset: RawDatasetOption }[] = [];
    
    Object.entries(datasetsByName).forEach(([datasetName, versions]) => {
      const latestVersion = versions[0];
      const taskInfo = latestVersion.sourceTask 
        ? `${latestVersion.sourceTask.name}.v${latestVersion.sourceTask.version}`
        : 'system';
      
      const value = `${taskInfo} - ${datasetName}`;
      const label = `${taskInfo} - ${datasetName}.v${latestVersion.version}`;
      
      options.push({ value, label, dataset: latestVersion });
    });
    
    return options.sort((a, b) => a.label.localeCompare(b.label));
  };

  // Get version options for selected dataset
  const getVersionOptionsForSelected = (): { value: string; label: string }[] => {
    if (!selectedDatasetForAdd) return [];
    
    const [, datasetName] = selectedDatasetForAdd.split(' - ');
    const datasetsByName = getDatasetsByName();
    const versions = datasetsByName[datasetName] || [];
    
    const options = [
      { value: 'latest', label: `Latest (v${versions[0]?.version || '?'})` }
    ];
    
    versions.forEach(version => {
      options.push({
        value: version.version.toString(),
        label: `v${version.version} (${new Date(version.createdAt).toLocaleDateString()})`
      });
    });
    
    return options;
  };

  const updateInputDataset = (index: number, updates: Partial<InputDatasetDependency>) => {
    const updated = inputDatasets.map((input, i) => 
      i === index ? { ...input, ...updates } : input
    );
    onInputDatasetsChange(updated);
  };

  const removeInputDataset = (index: number) => {
    const updated = inputDatasets.filter((_, i) => i !== index);
    onInputDatasetsChange(updated);
  };

  const addRequiredColumn = (inputIndex: number) => {
    const newColumn: InputColumnSpec = {
      name: '',
      type: 'string',
      required: true,
      description: ''
    };
    
    const updated = inputDatasets.map((input, i) => {
      if (i === inputIndex) {
        return {
          ...input,
          requiredColumns: [...(input.requiredColumns || []), newColumn]
        };
      }
      return input;
    });
    
    onInputDatasetsChange(updated);
  };

  const updateRequiredColumn = (
    inputIndex: number, 
    columnIndex: number, 
    updates: Partial<InputColumnSpec>
  ) => {
    const updated = inputDatasets.map((input, i) => {
      if (i === inputIndex && input.requiredColumns) {
        const updatedColumns = input.requiredColumns.map((col, j) =>
          j === columnIndex ? { ...col, ...updates } : col
        );
        return { ...input, requiredColumns: updatedColumns };
      }
      return input;
    });
    
    onInputDatasetsChange(updated);
  };

  const removeRequiredColumn = (inputIndex: number, columnIndex: number) => {
    const updated = inputDatasets.map((input, i) => {
      if (i === inputIndex && input.requiredColumns) {
        const updatedColumns = input.requiredColumns.filter((_, j) => j !== columnIndex);
        return { ...input, requiredColumns: updatedColumns };
      }
      return input;
    });
    
    onInputDatasetsChange(updated);
  };

  // Group datasets by name to show available versions
  const getDatasetsByName = (): Record<string, RawDatasetOption[]> => {
    const grouped: Record<string, RawDatasetOption[]> = {};
    availableDatasets.forEach(dataset => {
      if (!grouped[dataset.name]) {
        grouped[dataset.name] = [];
      }
      grouped[dataset.name].push(dataset);
    });
    
    // Sort versions within each group (newest first)
    Object.keys(grouped).forEach(name => {
      grouped[name].sort((a, b) => b.version - a.version);
    });
    
    return grouped;
  };

  const getDatasetById = (id: number): RawDatasetOption | undefined => {
    return availableDatasets.find(d => d.id === id);
  };

  const getDatasetVersions = (datasetName: string): RawDatasetOption[] => {
    return availableDatasets
      .filter(d => d.name === datasetName)
      .sort((a, b) => b.version - a.version);
  };

  const getSchemaColumns = (datasetId: number, version?: number): string[] => {
    const dataset = version 
      ? availableDatasets.find(d => d.id === datasetId && d.version === version)
      : getDatasetById(datasetId);
    
    if (!dataset?.schema) return [];
    
    // Extract column names from schema
    if (dataset.schema.columns && Array.isArray(dataset.schema.columns)) {
      return dataset.schema.columns;
    }
    
    // Fallback: extract from dtypes if available
    if (dataset.schema.dtypes && typeof dataset.schema.dtypes === 'object') {
      return Object.keys(dataset.schema.dtypes);
    }
    
    return [];
  };

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2 text-gray-600">Loading available datasets...</span>
      </div>
    );
  }

  return (
    <div className="p-6 overflow-y-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-lg font-medium text-gray-900">Input Datasets</h3>
          {currentTaskId && (
            <p className="text-sm text-gray-500 mt-1">
              Datasets created by this task are hidden to prevent recursive dependencies.
            </p>
          )}
        </div>
        {canEdit && (
          <button
            onClick={addInputDataset}
            className="inline-flex items-center px-3 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            Add Input Dataset
          </button>
        )}
      </div>

      {/* Guided Add Dataset Panel */}
      {showAddPanel && canEdit && (
        <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600 mb-6">
          <h4 className="text-md font-medium mb-3">Add Input Dataset</h4>
          
          <div className="space-y-3">
            {/* Dataset Selection */}
            <div>
              <label className="block text-sm font-medium mb-1">
                Select Dataset:
              </label>
              <select
                value={selectedDatasetForAdd}
                onChange={(e) => {
                  setSelectedDatasetForAdd(e.target.value);
                  setSelectedVersionForAdd('latest'); // Reset version when dataset changes
                }}
                className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
              >
                <option value="">Choose a dataset...</option>
                {getDatasetOptions().map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>

              {/* Show dataset details when selected */}
              {selectedDatasetForAdd && (() => {
                const selectedOption = getDatasetOptions().find(opt => opt.value === selectedDatasetForAdd);
                const dataset = selectedOption?.dataset;
                return dataset ? (
                  <div className="mt-2 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h5 className="font-medium text-blue-900 dark:text-blue-100">
                          {dataset.name}.v{dataset.version}
                        </h5>
                        {dataset.description && (
                          <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
                            {dataset.description}
                          </p>
                        )}
                        <div className="flex items-center space-x-4 mt-2 text-sm text-blue-600 dark:text-blue-400">
                          <span>{dataset.format}</span>
                          <span>{new Date(dataset.createdAt).toLocaleDateString()}</span>
                        </div>
                        <div className="text-sm text-blue-600 dark:text-blue-400 mt-1">
                          {dataset.sourceTask ? (
                            <>Created by: {dataset.sourceTask.name}.v{dataset.sourceTask.version}</>
                          ) : (
                            <>System dataset</>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : null;
              })()}
            </div>

            {/* Version Selection */}
            {selectedDatasetForAdd && (
              <div>
                <label className="block text-sm font-medium mb-1">
                  Select Version:
                </label>
                <select
                  value={selectedVersionForAdd}
                  onChange={(e) => setSelectedVersionForAdd(e.target.value)}
                  className="w-full p-2 border rounded dark:bg-gray-700 dark:border-gray-600"
                >
                  {getVersionOptionsForSelected().map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex gap-2 pt-2">
              <button
                onClick={confirmAddDataset}
                disabled={!selectedDatasetForAdd}
                className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                Add Dataset
              </button>
              <button
                onClick={cancelAddDataset}
                className="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {inputDatasets.length === 0 && !showAddPanel ? (
        <div className="text-center py-8 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
          <svg className="mx-auto h-12 w-12 text-gray-400" stroke="currentColor" fill="none" viewBox="0 0 48 48">
            <path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <h3 className="mt-2 text-sm font-medium text-gray-900">No input datasets</h3>
          <p className="mt-1 text-sm text-gray-500">
            This task will run without any input datasets. Add input datasets to make existing data available to your script.
          </p>
          {availableDatasets.length === 0 && (
            <p className="mt-1 text-sm text-gray-400">
              {currentTaskId ? 
                "No compatible datasets available (datasets from this task are hidden to prevent recursive dependencies)." :
                "No datasets available in the system yet."
              }
            </p>
          )}
          {canEdit && availableDatasets.length > 0 && (
            <div className="mt-6">
              <button
                onClick={addInputDataset}
                className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Add First Input Dataset
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {inputDatasets.map((input, inputIndex) => {
            const selectedDataset = getDatasetById(input.datasetId);
            const versions = selectedDataset ? getDatasetVersions(selectedDataset.name) : [];
            const schemaColumns = getSchemaColumns(input.datasetId, input.version);
            const datasetsByName = getDatasetsByName();
            
            return (
              <div key={inputIndex} className="bg-white border border-gray-200 rounded-lg p-6">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-md font-medium text-gray-900">
                    Input Dataset #{inputIndex + 1}
                  </h4>
                  {canEdit && (
                    <button
                      onClick={() => removeInputDataset(inputIndex)}
                      className="text-red-600 hover:text-red-800 p-1"
                      title="Remove input dataset"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  )}
                </div>

                {/* Dataset Selection */}
                {!selectedDataset ? (
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-3">
                      Select Dataset
                    </label>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-96 overflow-y-auto">
                      {Object.entries(datasetsByName).map(([name, versions]) => {
                        const latestVersion = versions[0];
                        return (
                          <DatasetSelectionCard
                            key={name}
                            name={name}
                            description={latestVersion.description}
                            version={latestVersion.version}
                            format={latestVersion.format}
                            sourceTask={latestVersion.sourceTask ? {
                              name: latestVersion.sourceTask.name,
                              version: latestVersion.sourceTask.version
                            } : null}
                            canEdit={canEdit}
                            availableVersions={versions.length}
                            onClick={() => canEdit && updateInputDataset(inputIndex, { 
                              datasetId: latestVersion.id
                            })}
                          />
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  /* Selected Dataset Card */
                  <div className="mb-4">
                    <SelectedDatasetCard
                      name={selectedDataset.name}
                      description={selectedDataset.description}
                      version={selectedDataset.version}
                      format={selectedDataset.format}
                      createdAt={selectedDataset.createdAt}
                      sourceTask={selectedDataset.sourceTask ? {
                        name: selectedDataset.sourceTask.name,
                        version: selectedDataset.sourceTask.version
                      } : null}
                      schemaColumns={schemaColumns}
                      canEdit={canEdit}
                      onChangeDataset={() => updateInputDataset(inputIndex, { datasetId: 0 })}
                    />
                  </div>
                )}

                {/* Version Selection - only show if dataset selected and multiple versions available */}
                {selectedDataset && versions.length > 1 && (
                  <div className="mb-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Version
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {versions.map(version => (
                        <div
                          key={`${version.id}-${version.version}`}
                          onClick={() => canEdit && updateInputDataset(inputIndex, { 
                            datasetId: version.id,
                            version: version.version 
                          })}
                          className={`p-3 border-2 rounded-lg cursor-pointer transition-colors ${
                            version.id === input.datasetId
                              ? 'border-blue-500 bg-blue-50'
                              : canEdit 
                                ? 'border-gray-200 hover:border-blue-300 hover:bg-blue-50'
                                : 'border-gray-100 bg-gray-50 cursor-not-allowed'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-gray-900">v{version.version}</span>
                            {version.id === input.datasetId && (
                              <svg className="w-4 h-4 text-blue-500" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                              </svg>
                            )}
                          </div>
                          <div className="text-xs text-gray-500 mt-1">
                            {new Date(version.createdAt).toLocaleDateString()}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Required Columns */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <label className="block text-sm font-medium text-gray-700">
                      Required Columns (optional)
                    </label>
                    {canEdit && (
                      <button
                        onClick={() => addRequiredColumn(inputIndex)}
                        className="text-sm text-blue-600 hover:text-blue-800"
                      >
                        + Add Column Requirement
                      </button>
                    )}
                  </div>

                  {input.requiredColumns && input.requiredColumns.length > 0 ? (
                    <div className="space-y-2">
                      {input.requiredColumns.map((column, columnIndex) => (
                        <div key={columnIndex} className="flex items-center space-x-2 p-2 bg-gray-50 rounded">
                          <input
                            type="text"
                            value={column.name}
                            onChange={(e) => updateRequiredColumn(inputIndex, columnIndex, { name: e.target.value })}
                            disabled={!canEdit}
                            placeholder="Column name"
                            className="flex-1 px-2 py-1 text-sm border border-gray-300 rounded focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
                          />
                          <select
                            value={column.type}
                            onChange={(e) => updateRequiredColumn(inputIndex, columnIndex, { type: e.target.value as 'string' | 'number' | 'boolean' | 'date' })}
                            disabled={!canEdit}
                            className="px-2 py-1 text-sm border border-gray-300 rounded focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
                          >
                            <option value="string">String</option>
                            <option value="number">Number</option>
                            <option value="boolean">Boolean</option>
                            <option value="date">Date</option>
                          </select>
                          <label className="flex items-center text-sm">
                            <input
                              type="checkbox"
                              checked={column.required}
                              onChange={(e) => updateRequiredColumn(inputIndex, columnIndex, { required: e.target.checked })}
                              disabled={!canEdit}
                              className="mr-1"
                            />
                            Required
                          </label>
                          {canEdit && (
                            <button
                              onClick={() => removeRequiredColumn(inputIndex, columnIndex)}
                              className="text-red-600 hover:text-red-800 p-1"
                              title="Remove column requirement"
                            >
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                              </svg>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500 italic">
                      No specific column requirements. The script will have access to all columns in the dataset.
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
