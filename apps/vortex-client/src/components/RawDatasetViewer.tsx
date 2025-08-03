import React, { useState, useEffect } from 'react';
import { trpc } from '../api';
import { MainContainer } from './layout/MainContainer';
import { LeftSidebar } from './layout/LeftSidebar';
import { LeftSidebarHeader } from './layout/LeftSidebarHeader';
import { LeftSidebarContent } from './layout/LeftSidebarContent';
import { MainContent } from './layout/MainContent';

interface RawDataset {
  id: number;
  name: string;
  description: string;
  tags: string[];
  status: 'completed' | 'error';
  error?: string | null;
  metadata?: Record<string, unknown> | null;
  schema?: Record<string, string> | null;
  format?: string | null;
  filePath: string;
  executionTime?: number | null;
  fileSize?: number | null;
  sourceTaskId: number;
  version: number;
  previousDatasetId?: number | null;
  sourceTask: {
    id: number;
    name: string;
    version: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

export const RawDatasetViewer: React.FC = () => {
  const [datasets, setDatasets] = useState<RawDataset[]>([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState<number | null>(
    null
  );
  const [selectedDataset, setSelectedDataset] = useState<RawDataset | null>(
    null
  );
  const [preview, setPreview] = useState<string | object | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Load datasets list - only show generation datasets, not feature datasets
  const loadDatasets = async () => {
    try {
      const list = await trpc.rawDatasetService.listBySourceType.query({
        sourceType: 'generation',
      });
      setDatasets(list);
    } catch (error) {
      console.error('Failed to load datasets:', error);
    }
  };

  // Load selected dataset
  const loadSelectedDataset = async (id: number) => {
    try {
      const dataset = await trpc.rawDatasetService.getById.query({ id });
      if (dataset) {
        setSelectedDataset(dataset);
      }
    } catch (error) {
      console.error('Failed to load dataset:', error);
    }
  };

  // Load preview for completed datasets
  const loadPreview = async (id: number) => {
    try {
      setIsLoading(true);
      const previewData = await trpc.rawDatasetService.getPreview.query({
        id,
        lines: 10,
      });
      setPreview(previewData);
      setShowPreview(true);
    } catch (error) {
      console.error('Failed to load preview:', error);
      setPreview(null);
    } finally {
      setIsLoading(false);
    }
  };

  // Initial load
  useEffect(() => {
    loadDatasets();
  }, []);

  // Load selected dataset when ID changes
  useEffect(() => {
    if (selectedDatasetId) {
      loadSelectedDataset(selectedDatasetId);
    }
  }, [selectedDatasetId]);

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this dataset?')) return;

    try {
      await trpc.rawDatasetService.delete.mutate({ id });
      await loadDatasets();
      if (selectedDatasetId === id) {
        setSelectedDatasetId(null);
        setSelectedDataset(null);
        setPreview(null);
        setShowPreview(false);
      }
    } catch (error) {
      console.error('Failed to delete dataset:', error);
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
          <h2 className="text-lg font-semibold">Generated Datasets</h2>
          <button
            onClick={loadDatasets}
            className="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 text-sm"
          >
            Refresh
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
              <div className="flex justify-between items-start mb-2">
                <div className="font-medium">{dataset.name}</div>
                <div className="flex items-center space-x-2">
                  <span className="px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded">
                    v{dataset.version}
                  </span>
                  <span
                    className={`px-2 py-1 text-xs rounded ${
                      dataset.status === 'completed'
                        ? 'bg-green-100 text-green-800'
                        : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {dataset.status}
                  </span>
                </div>
              </div>

              <div className="text-sm text-gray-600 mb-2">
                {dataset.description}
              </div>

              {/* Source Task Info */}
              <div className="text-xs text-gray-500 mb-2">
                From: {dataset.sourceTask.name} (v{dataset.sourceTask.version})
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
                <div className="text-xs text-gray-500">
                  {dataset.executionTime && (
                    <span>{formatExecutionTime(dataset.executionTime)} </span>
                  )}
                  {dataset.fileSize && (
                    <span>{formatFileSize(dataset.fileSize)}</span>
                  )}
                </div>

                <div className="text-xs text-gray-500">
                  {new Date(dataset.createdAt).toLocaleDateString()}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 p-4">
        {selectedDataset ? (
          <div className="bg-white rounded-lg p-6 h-full overflow-y-auto">
            {/* Dataset Header */}
            <div className="mb-6">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h1 className="text-2xl font-bold text-gray-900">
                    {selectedDataset.name}
                  </h1>
                  <p className="text-gray-600 mt-1">
                    {selectedDataset.description}
                  </p>
                </div>
                <div className="flex space-x-2">
                  <button
                    onClick={() => loadPreview(selectedDataset.id)}
                    disabled={isLoading}
                    className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-gray-300"
                  >
                    {isLoading ? 'Loading...' : 'Preview Data'}
                  </button>
                  <button
                    onClick={() => handleDelete(selectedDataset.id)}
                    className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
                  >
                    Delete
                  </button>
                </div>
              </div>

              {/* Source Task Info */}
              <div className="bg-blue-50 p-3 rounded mb-4">
                <h3 className="text-sm font-medium text-blue-900 mb-1">
                  Source Task
                </h3>
                <p className="text-sm text-blue-700">
                  {selectedDataset.sourceTask.name} (Version{' '}
                  {selectedDataset.sourceTask.version})
                </p>
              </div>

              {/* Dataset Version Info */}
              <div className="bg-gray-50 p-3 rounded mb-4">
                <h3 className="text-sm font-medium text-gray-700 mb-1">
                  Dataset Version
                </h3>
                <div className="flex items-center space-x-2">
                  <span className="text-sm font-medium">
                    v{selectedDataset.version}
                  </span>
                  {selectedDataset.previousDatasetId && (
                    <span className="text-sm text-purple-600">
                      ↻ Re-execution result (differs from previous version)
                    </span>
                  )}
                  {!selectedDataset.previousDatasetId &&
                    selectedDataset.version === 1 && (
                      <span className="text-sm text-green-600">
                        ✨ Initial execution
                      </span>
                    )}
                </div>
              </div>

              {/* Tags */}
              {selectedDataset.tags && selectedDataset.tags.length > 0 && (
                <div className="mb-4">
                  <h3 className="text-sm font-medium text-gray-700 mb-2">
                    Tags
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedDataset.tags.map(tag => (
                      <span
                        key={tag}
                        className="px-3 py-1 text-sm bg-blue-100 text-blue-800 rounded-full"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Error Display */}
            {selectedDataset.error && (
              <div className="mb-6">
                <h3 className="text-sm font-medium text-red-700 mb-2">
                  Error:
                </h3>
                <pre className="bg-red-50 p-4 border border-red-200 rounded text-sm font-mono whitespace-pre-wrap text-red-800">
                  {selectedDataset.error}
                </pre>
              </div>
            )}

            {/* Dataset Info */}
            {selectedDataset.status === 'completed' &&
              selectedDataset.metadata && (
                <div className="mb-6">
                  <h3 className="text-sm font-medium text-gray-700 mb-3">
                    Dataset Information
                  </h3>
                  <div className="grid grid-cols-2 gap-4 bg-gray-50 p-4 rounded">
                    <div>
                      <div className="text-sm text-gray-600">Format</div>
                      <div className="font-medium">
                        {selectedDataset.format}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-600">File Size</div>
                      <div className="font-medium">
                        {formatFileSize(selectedDataset.fileSize)}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-600">
                        Execution Time
                      </div>
                      <div className="font-medium">
                        {formatExecutionTime(selectedDataset.executionTime)}
                      </div>
                    </div>
                    <div>
                      <div className="text-sm text-gray-600">Created</div>
                      <div className="font-medium">
                        {new Date(selectedDataset.createdAt).toLocaleString()}
                      </div>
                    </div>
                  </div>

                  {/* Schema */}
                  {selectedDataset.schema &&
                    Object.keys(selectedDataset.schema).length > 0 && (
                      <div className="mt-4">
                        <h4 className="text-sm font-medium text-gray-700 mb-2">
                          Schema
                        </h4>
                        <div className="bg-white border rounded p-3">
                          {Object.entries(selectedDataset.schema).map(
                            ([col, type]) => (
                              <div
                                key={col}
                                className="flex justify-between py-1 text-sm"
                              >
                                <span className="font-medium">{col}</span>
                                <span className="text-gray-600">{type}</span>
                              </div>
                            )
                          )}
                        </div>
                      </div>
                    )}

                  {/* Additional Metadata */}
                  {selectedDataset.metadata.shape && (
                    <div className="mt-4">
                      <h4 className="text-sm font-medium text-gray-700 mb-2">
                        Additional Info
                      </h4>
                      <div className="bg-white border rounded p-3 text-sm">
                        <div>
                          <strong>Shape:</strong>{' '}
                          {selectedDataset.metadata.shape
                            ? String(selectedDataset.metadata.shape)
                            : 'N/A'}
                        </div>
                        {selectedDataset.metadata.memory_usage && (
                          <div>
                            <strong>Memory Usage:</strong>{' '}
                            {String(selectedDataset.metadata.memory_usage)}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

            {/* Data Preview */}
            {showPreview && preview && (
              <div className="mb-6">
                <h3 className="text-sm font-medium text-gray-700 mb-2">
                  Data Preview
                </h3>
                <pre className="bg-gray-900 text-green-400 p-4 border rounded text-xs font-mono whitespace-pre-wrap max-h-96 overflow-y-auto">
                  {typeof preview === 'string'
                    ? preview
                    : JSON.stringify(preview, null, 2)}
                </pre>
              </div>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-lg p-6 h-full flex items-center justify-center">
            <div className="text-center text-gray-500">
              <div className="text-6xl mb-4">📊</div>
              <p className="text-lg">
                Select a dataset from the sidebar to view details
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
