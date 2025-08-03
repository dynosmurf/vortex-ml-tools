import React, { useState, useEffect } from 'react';
import { trpc } from '../api';
import {
  MainContainer,
  LeftSidebar,
  LeftSidebarHeader,
  LeftSidebarContent,
  MainContent,
} from './layout';
import { DatasetCard } from './cards';

interface FeatureDataset {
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
  sourceType: 'feature';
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

export const FeatureDatasetViewer: React.FC = () => {
  const [datasets, setDatasets] = useState<FeatureDataset[]>([]);
  const [selectedDatasetId, setSelectedDatasetId] = useState<number | null>(
    null
  );
  const [selectedDataset, setSelectedDataset] = useState<FeatureDataset | null>(
    null
  );
  const [preview, setPreview] = useState<string | object | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Load feature datasets list
  const loadDatasets = async () => {
    try {
      const list = await trpc.rawDatasetService.listBySourceType.query({
        sourceType: 'feature',
      });
      setDatasets(list as FeatureDataset[]);
    } catch (error) {
      console.error('Failed to load feature datasets:', error);
    }
  };

  // Load selected dataset
  const loadSelectedDataset = async (id: number) => {
    try {
      const dataset = await trpc.rawDatasetService.getById.query({ id });
      if (dataset && dataset.sourceType === 'feature') {
        setSelectedDataset(dataset as FeatureDataset);
      }
    } catch (error) {
      console.error('Failed to load feature dataset:', error);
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
    if (!confirm('Are you sure you want to delete this feature dataset?'))
      return;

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
      console.error('Failed to delete feature dataset:', error);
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
    <MainContainer>
      <div className="flex h-full">
        {/* Sidebar - Feature Datasets List */}
        <LeftSidebar width="lg">
          <LeftSidebarHeader>
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-semibold">Generated Features</h2>
              <button
                onClick={loadDatasets}
                className="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 text-sm"
              >
                Refresh
              </button>
            </div>
          </LeftSidebarHeader>

          <LeftSidebarContent>
            {datasets.length === 0 ? (
              <div className="text-center text-gray-500 py-8">
                <div className="text-4xl mb-2">🎯</div>
                <p className="text-sm">No feature datasets generated yet</p>
                <p className="text-xs text-gray-400 mt-1">
                  Create and execute feature engineering tasks to see results
                  here
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {datasets.map(dataset => (
                  <DatasetCard
                    key={dataset.id}
                    id={dataset.id}
                    name={dataset.name}
                    status={dataset.status}
                    version={dataset.version}
                    tags={dataset.tags}
                    isSelected={selectedDatasetId === dataset.id}
                    fileSize={dataset.fileSize}
                    createdAt={dataset.createdAt}
                    sourceTaskName={dataset.sourceTask.name}
                    sourceTaskVersion={dataset.sourceTask.version}
                    datasetType="feature"
                    onClick={setSelectedDatasetId}
                  />
                ))}
              </div>
            )}
          </LeftSidebarContent>
        </LeftSidebar>

        {/* Main Content */}
        <MainContent>
          <div className="p-4 h-full">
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
                        {isLoading ? 'Loading...' : 'Preview Features'}
                      </button>
                      <button
                        onClick={() => handleDelete(selectedDataset.id)}
                        className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  {/* Source Feature Task Info */}
                  <div className="bg-purple-50 p-3 rounded mb-4">
                    <h3 className="text-sm font-medium text-purple-900 mb-1">
                      Source Feature Task
                    </h3>
                    <p className="text-sm text-purple-700">
                      {selectedDataset.sourceTask.name} (Version{' '}
                      {selectedDataset.sourceTask.version})
                    </p>
                  </div>

                  {/* Dataset Version Info */}
                  <div className="bg-gray-50 p-3 rounded mb-4">
                    <h3 className="text-sm font-medium text-gray-700 mb-1">
                      Feature Dataset Version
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
                            ✨ Initial feature generation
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
                            className="px-3 py-1 text-sm bg-purple-100 text-purple-800 rounded-full"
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

                {/* Feature Dataset Info */}
                {selectedDataset.status === 'completed' &&
                  selectedDataset.metadata && (
                    <div className="mb-6">
                      <h3 className="text-sm font-medium text-gray-700 mb-3">
                        Feature Dataset Information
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
                            Generation Time
                          </div>
                          <div className="font-medium">
                            {formatExecutionTime(selectedDataset.executionTime)}
                          </div>
                        </div>
                        <div>
                          <div className="text-sm text-gray-600">Created</div>
                          <div className="font-medium">
                            {new Date(
                              selectedDataset.createdAt
                            ).toLocaleString()}
                          </div>
                        </div>
                      </div>

                      {/* Features Schema */}
                      {selectedDataset.schema &&
                        Object.keys(selectedDataset.schema).length > 0 && (
                          <div className="mt-4">
                            <h4 className="text-sm font-medium text-gray-700 mb-2">
                              Generated Features
                            </h4>
                            <div className="bg-white border rounded p-3">
                              <div className="text-xs text-gray-500 mb-2">
                                {Object.keys(selectedDataset.schema).length}{' '}
                                features created
                              </div>
                              {Object.entries(selectedDataset.schema).map(
                                ([col, type]) => (
                                  <div
                                    key={col}
                                    className="flex justify-between py-1 text-sm border-b border-gray-100 last:border-b-0"
                                  >
                                    <span className="font-medium text-purple-700">
                                      🎯 {col}
                                    </span>
                                    <span className="text-gray-600">
                                      {type}
                                    </span>
                                  </div>
                                )
                              )}
                            </div>
                          </div>
                        )}

                      {/* Additional Metadata */}
                      {selectedDataset.metadata.rows && (
                        <div className="mt-4">
                          <h4 className="text-sm font-medium text-gray-700 mb-2">
                            Dataset Statistics
                          </h4>
                          <div className="bg-white border rounded p-3 text-sm">
                            <div>
                              <strong>Rows:</strong>{' '}
                              {String(selectedDataset.metadata.rows)}
                            </div>
                            <div>
                              <strong>Features:</strong>{' '}
                              {String(
                                selectedDataset.metadata.columns || 'N/A'
                              )}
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

                {/* Feature Data Preview */}
                {showPreview && preview && (
                  <div className="mb-6">
                    <h3 className="text-sm font-medium text-gray-700 mb-2">
                      Feature Data Preview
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
                  <div className="text-6xl mb-4">🎯</div>
                  <p className="text-lg">
                    Select a feature dataset from the sidebar to view details
                  </p>
                  <p className="text-sm text-gray-400 mt-2">
                    Feature datasets contain the engineered features created by
                    your feature tasks
                  </p>
                </div>
              </div>
            )}
          </div>
        </MainContent>
      </div>
    </MainContainer>
  );
};
