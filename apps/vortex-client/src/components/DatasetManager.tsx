import React, { useState, useEffect, useCallback, useRef } from 'react';
import { trpc } from '../api';

interface RawDataset {
  id: number;
  name: string;
  description: string;
  script: string;
  tags: string[];
  status: 'pending' | 'generating' | 'completed' | 'error';
  error?: string | null;
  executionOutput?: string | null;
  metadata?: Record<string, unknown> | null;
  schema?: Record<string, string> | null;
  format?: string | null;
  filePath?: string | null;
  executionTime?: number | null;
  fileSize?: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export const DatasetManager: React.FC = () => {
  const [datasets, setDatasets] = useState<RawDataset[]>([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState<number | null>(
    null
  );
  const [selectedDataset, setSelectedDataset] = useState<RawDataset | null>(
    null
  );
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [script, setScript] = useState(`# Import the RawDataset class
from vortex_dataset import RawDataset
import pandas as pd
import numpy as np

# Generate your dataset here
data = pd.DataFrame({
    'column1': np.random.randn(100),
    'column2': np.random.randint(0, 10, 100),
    'column3': ['A', 'B', 'C'] * 33 + ['A']
})

# Create and return the dataset
dataset = RawDataset(
    name="my_sample_dataset",
    description="A sample dataset with random data",
    data=data,
    format="csv",
    tags=["sample", "random", "demo"]
)

return dataset`);
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [preview, setPreview] = useState<string | object | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [pollingInterval, setPollingInterval] = useState<NodeJS.Timeout | null>(
    null
  );
  const outputRef = useRef<HTMLDivElement>(null);

  // Load datasets list
  const loadDatasets = async () => {
    try {
      const list = await trpc.rawDatasetService.list.query();
      setDatasets(list);
    } catch (error) {
      console.error('Failed to load datasets:', error);
    }
  };

  // Load selected dataset
  const loadSelectedDataset = useCallback(
    async (id: number) => {
      try {
        const dataset = await trpc.rawDatasetService.getById.query({ id });
        if (dataset) {
          setSelectedDataset(dataset);
          if (!isEditing) {
            setName(dataset.name);
            setDescription(dataset.description);
            setScript(dataset.script);
            setTags(dataset.tags || []);
          }
        }
      } catch (error) {
        console.error('Failed to load dataset:', error);
      }
    },
    [isEditing]
  );

  // Load preview for completed datasets
  const loadPreview = async (id: number) => {
    try {
      const previewData = await trpc.rawDatasetService.getPreview.query({
        id,
        lines: 10,
      });
      setPreview(previewData);
      setShowPreview(true);
    } catch (error) {
      console.error('Failed to load preview:', error);
      setPreview(null);
    }
  };

  // Initial load
  useEffect(() => {
    loadDatasets();
  }, []);

  // Auto-refresh for generating datasets
  useEffect(() => {
    const hasGeneratingDatasets = datasets.some(d => d.status === 'generating');

    if (hasGeneratingDatasets) {
      const interval = setInterval(() => {
        loadDatasets();
        if (selectedDatasetId) {
          loadSelectedDataset(selectedDatasetId);
        }
      }, 2000); // Poll every 2 seconds

      setPollingInterval(interval);

      return () => {
        clearInterval(interval);
        setPollingInterval(null);
      };
    } else {
      if (pollingInterval) {
        clearInterval(pollingInterval);
        setPollingInterval(null);
      }
    }
  }, [datasets, selectedDatasetId, pollingInterval, loadSelectedDataset]);

  // Auto-scroll execution output to bottom
  useEffect(() => {
    if (outputRef.current && selectedDataset?.status === 'generating') {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [selectedDataset?.executionOutput, selectedDataset?.status]);

  // Load selected dataset when ID changes
  useEffect(() => {
    if (selectedDatasetId) {
      const loadSelected = async () => {
        try {
          const dataset = await trpc.rawDatasetService.getById.query({
            id: selectedDatasetId,
          });
          if (dataset) {
            setSelectedDataset(dataset);
            if (!isEditing) {
              setName(dataset.name);
              setDescription(dataset.description);
              setScript(dataset.script);
              setTags(dataset.tags || []);
            }
          }
        } catch (error) {
          console.error('Failed to load dataset:', error);
        }
      };
      loadSelected();
    }
  }, [selectedDatasetId, isEditing]);

  const resetForm = () => {
    setName('');
    setDescription('');
    setScript(`# Import the RawDataset class
from vortex_dataset import RawDataset
import pandas as pd
import numpy as np

# Generate your dataset here
data = pd.DataFrame({
    'column1': np.random.randn(100),
    'column2': np.random.randint(0, 10, 100),
    'column3': ['A', 'B', 'C'] * 33 + ['A']
})

# Create and return the dataset
dataset = RawDataset(
    name="my_sample_dataset",
    description="A sample dataset with random data",
    data=data,
    format="csv",
    tags=["sample", "random", "demo"]
)

return dataset`);
    setTags([]);
    setTagInput('');
    setSelectedDatasetId(null);
    setSelectedDataset(null);
    setIsEditing(false);
    setPreview(null);
    setShowPreview(false);
  };

  const handleAddTag = () => {
    if (tagInput.trim() && !tags.includes(tagInput.trim())) {
      setTags([...tags, tagInput.trim()]);
      setTagInput('');
      if (selectedDatasetId && !isEditing) setIsEditing(true);
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
    if (selectedDatasetId && !isEditing) setIsEditing(true);
  };

  const handleSave = async () => {
    if (!name.trim() || !script.trim()) return;

    setIsLoading(true);
    try {
      if (selectedDatasetId && isEditing) {
        await trpc.rawDatasetService.update.mutate({
          id: selectedDatasetId,
          name,
          description,
          script,
          tags,
        });
        await loadSelectedDataset(selectedDatasetId);
      } else {
        const newDataset = await trpc.rawDatasetService.create.mutate({
          name,
          description,
          script,
          tags,
        });
        setSelectedDatasetId(newDataset.id);
      }
      await loadDatasets();
      setIsEditing(false);
    } catch (error) {
      console.error('Failed to save dataset:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleExecute = async () => {
    if (!selectedDatasetId) return;

    setIsLoading(true);
    try {
      // Clear previous execution output
      if (selectedDataset) {
        setSelectedDataset({
          ...selectedDataset,
          executionOutput: null,
          status: 'generating',
        });
      }

      await trpc.rawDatasetService.execute.mutate({ id: selectedDatasetId });
      await loadSelectedDataset(selectedDatasetId);
      await loadDatasets();
    } catch (error) {
      console.error('Failed to execute dataset generation:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedDatasetId) return;

    if (!confirm('Are you sure you want to delete this dataset?')) return;

    setIsLoading(true);
    try {
      await trpc.rawDatasetService.delete.mutate({ id: selectedDatasetId });
      await loadDatasets();
      resetForm();
    } catch (error) {
      console.error('Failed to delete dataset:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const formatFileSize = (bytes?: number | null) => {
    if (!bytes) return '';
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    if (bytes === 0) return '0 Bytes';
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return Math.round((bytes / Math.pow(1024, i)) * 100) / 100 + ' ' + sizes[i];
  };

  const formatExecutionTime = (time?: number | null) => {
    if (!time) return '';
    return `${time.toFixed(2)}s`;
  };

  return (
    <div className="flex h-full bg-gray-100">
      {/* Sidebar - Datasets List */}
      <div className="w-1/3 bg-white border-r border-gray-200 p-4 overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold">Raw Datasets</h2>
          <button
            onClick={resetForm}
            className="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 text-sm"
          >
            New Dataset
          </button>
        </div>

        <div className="space-y-3">
          {datasets.map(dataset => (
            <div
              key={dataset.id}
              onClick={() => setSelectedDatasetId(dataset.id)}
              className={`p-3 border rounded cursor-pointer ${
                selectedDatasetId === dataset.id
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="font-medium">{dataset.name}</div>
              <div className="text-sm text-gray-600 mb-2">
                {dataset.description}
              </div>

              {/* Tags */}
              {dataset.tags && dataset.tags.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-2">
                  {dataset.tags.slice(0, 3).map(tag => (
                    <span
                      key={tag}
                      className="px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded"
                    >
                      {tag}
                    </span>
                  ))}
                  {dataset.tags.length > 3 && (
                    <span className="text-xs text-gray-500">
                      +{dataset.tags.length - 3} more
                    </span>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between">
                <span
                  className={`px-2 py-1 text-xs rounded ${
                    dataset.status === 'completed'
                      ? 'bg-green-100 text-green-800'
                      : dataset.status === 'error'
                        ? 'bg-red-100 text-red-800'
                        : dataset.status === 'generating'
                          ? 'bg-yellow-100 text-yellow-800'
                          : 'bg-gray-100 text-gray-800'
                  }`}
                >
                  {dataset.status}
                </span>

                <div className="text-xs text-gray-500">
                  {dataset.executionTime && (
                    <span>{formatExecutionTime(dataset.executionTime)} </span>
                  )}
                  {dataset.fileSize && (
                    <span>{formatFileSize(dataset.fileSize)}</span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 p-4">
          <div className="space-y-4">
            {/* Name and Description */}
            <div className="flex space-x-4">
              <input
                type="text"
                placeholder="Dataset name"
                value={name}
                onChange={e => {
                  setName(e.target.value);
                  if (selectedDatasetId && !isEditing) setIsEditing(true);
                }}
                className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <input
                type="text"
                placeholder="Description"
                value={description}
                onChange={e => {
                  setDescription(e.target.value);
                  if (selectedDatasetId && !isEditing) setIsEditing(true);
                }}
                className="flex-1 px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Tags */}
            <div>
              <div className="flex space-x-2 mb-2">
                <input
                  type="text"
                  placeholder="Add tag..."
                  value={tagInput}
                  onChange={e => setTagInput(e.target.value)}
                  onKeyPress={e => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                  className="px-3 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  onClick={handleAddTag}
                  className="px-3 py-1 text-sm bg-gray-500 text-white rounded hover:bg-gray-600"
                >
                  Add Tag
                </button>
              </div>

              {tags.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {tags.map(tag => (
                    <span
                      key={tag}
                      className="inline-flex items-center px-2 py-1 text-sm bg-blue-100 text-blue-800 rounded"
                    >
                      {tag}
                      <button
                        onClick={() => handleRemoveTag(tag)}
                        className="ml-1 text-blue-600 hover:text-blue-800"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex space-x-2">
              <button
                onClick={handleSave}
                disabled={!name.trim() || !script.trim() || isLoading}
                className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 disabled:bg-gray-300"
              >
                {isLoading
                  ? 'Saving...'
                  : selectedDatasetId && isEditing
                    ? 'Update'
                    : 'Save'}
              </button>

              <button
                onClick={handleExecute}
                disabled={
                  !selectedDatasetId ||
                  selectedDataset?.status === 'generating' ||
                  isLoading
                }
                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-gray-300"
              >
                {selectedDataset?.status === 'generating'
                  ? 'Generating...'
                  : 'Generate Dataset'}
              </button>

              {selectedDataset?.status === 'completed' && (
                <button
                  onClick={() => loadPreview(selectedDatasetId!)}
                  className="px-4 py-2 bg-purple-500 text-white rounded hover:bg-purple-600"
                >
                  Preview Data
                </button>
              )}

              {selectedDatasetId && (
                <button
                  onClick={handleDelete}
                  disabled={isLoading}
                  className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600 disabled:bg-gray-300"
                >
                  Delete
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 flex">
          {/* Script Editor */}
          <div className="w-1/2 p-4">
            <h3 className="text-sm font-medium text-gray-700 mb-2">
              Dataset Generation Script
            </h3>
            <div className="text-xs text-gray-500 mb-2">
              Your script must return a RawDataset instance. Import it from
              vortex_dataset.
            </div>
            <textarea
              value={script}
              onChange={e => {
                setScript(e.target.value);
                if (selectedDatasetId && !isEditing) setIsEditing(true);
              }}
              className="w-full h-full font-mono text-sm p-4 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="# Your dataset generation script..."
            />
          </div>

          {/* Results Panel */}
          <div className="w-1/2 p-4 bg-gray-50">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-gray-700">Results</h3>
              {selectedDataset?.executionTime && (
                <span className="text-sm text-gray-500">
                  Generated in{' '}
                  {formatExecutionTime(selectedDataset.executionTime)}
                </span>
              )}
            </div>

            {selectedDataset?.status === 'generating' && (
              <div className="text-yellow-600 mb-4">
                🔄 Generating dataset...
              </div>
            )}

            {/* Real-time execution output */}
            {selectedDataset &&
              (selectedDataset.status === 'generating' ||
                selectedDataset.executionOutput) && (
                <div className="mb-4">
                  <h4 className="text-sm font-medium text-blue-700 mb-1">
                    Execution Output:
                  </h4>
                  <div
                    ref={outputRef}
                    className="bg-black text-green-400 p-3 border rounded text-xs font-mono whitespace-pre-wrap max-h-64 overflow-y-auto"
                  >
                    {selectedDataset.executionOutput || 'Starting execution...'}
                    {selectedDataset.status === 'generating' && (
                      <span className="animate-pulse">█</span>
                    )}
                  </div>
                </div>
              )}

            {selectedDataset?.error && (
              <div className="mb-4">
                <h4 className="text-sm font-medium text-red-700 mb-1">
                  Error:
                </h4>
                <pre className="bg-red-50 p-3 border border-red-200 rounded text-sm font-mono whitespace-pre-wrap text-red-800">
                  {selectedDataset.error}
                </pre>
              </div>
            )}

            {selectedDataset?.status === 'completed' &&
              selectedDataset.metadata && (
                <div className="mb-4">
                  <h4 className="text-sm font-medium text-green-700 mb-1">
                    Dataset Info:
                  </h4>
                  <div className="bg-white p-3 border rounded text-sm space-y-1">
                    <div>
                      <strong>Format:</strong> {selectedDataset.format}
                    </div>
                    <div>
                      <strong>Shape:</strong>{' '}
                      {String(selectedDataset.metadata.shape || 'unknown')}
                    </div>
                    <div>
                      <strong>Memory:</strong>{' '}
                      {String(
                        selectedDataset.metadata.memory_usage || 'unknown'
                      )}
                    </div>
                    <div>
                      <strong>File Size:</strong>{' '}
                      {formatFileSize(selectedDataset.fileSize)}
                    </div>
                    {selectedDataset.schema &&
                      Object.keys(selectedDataset.schema).length > 0 && (
                        <div className="mt-2">
                          <strong>Schema:</strong>
                          <div className="ml-2 mt-1">
                            {Object.entries(selectedDataset.schema).map(
                              ([col, type]) => (
                                <div key={col} className="text-xs">
                                  {col}: {type}
                                </div>
                              )
                            )}
                          </div>
                        </div>
                      )}
                  </div>
                </div>
              )}

            {showPreview && preview && (
              <div className="mb-4">
                <h4 className="text-sm font-medium text-gray-700 mb-1">
                  Data Preview:
                </h4>
                <pre className="bg-white p-3 border rounded text-xs font-mono whitespace-pre-wrap max-h-64 overflow-y-auto">
                  {typeof preview === 'string'
                    ? preview
                    : JSON.stringify(preview, null, 2)}
                </pre>
              </div>
            )}

            {!selectedDataset && (
              <div className="text-gray-500 text-sm">
                Select a dataset from the sidebar or create a new one to see
                results here.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
