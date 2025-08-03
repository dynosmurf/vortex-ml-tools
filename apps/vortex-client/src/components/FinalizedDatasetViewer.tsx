import React, { useState, useEffect } from 'react';
import { trpc } from '../api';
import {
  MainContainer,
  LeftSidebar,
  LeftSidebarHeader,
  LeftSidebarContent,
  MainContent,
} from './layout';
import { DatasetCard } from './cards/DatasetCard';

interface FinalizedDataset {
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
  sourceType: 'finalize';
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

interface FinalizedDatasetGroup {
  taskId: number;
  taskName: string;
  version: number;
  datasets: FinalizedDataset[];
  createdAt: Date;
  totalFileSize: number;
  avgExecutionTime: number;
}

export const FinalizedDatasetViewer: React.FC = () => {
  const [datasets, setDatasets] = useState<FinalizedDataset[]>([]);
  const [selectedGroupKey, setSelectedGroupKey] = useState<string | null>(null);
  const [selectedGroup, setSelectedGroup] =
    useState<FinalizedDatasetGroup | null>(null);
  const [preview, setPreview] = useState<string | object | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Load finalized datasets list
  const loadDatasets = async () => {
    try {
      const list = await trpc.rawDatasetService.listBySourceType.query({
        sourceType: 'finalize',
      });
      setDatasets(list as FinalizedDataset[]);
    } catch (error) {
      console.error('Failed to load finalized datasets:', error);
    }
  };

  // Load selected group
  const loadSelectedGroup = (groupData: FinalizedDatasetGroup) => {
    setSelectedGroup(groupData);
  };

  // Initial load
  useEffect(() => {
    loadDatasets();
  }, []);

  // Group datasets by task and version
  const datasetGroups = React.useMemo(() => {
    const groups: Record<string, FinalizedDatasetGroup> = {};

    datasets.forEach(dataset => {
      const key = `${dataset.sourceTaskId}-v${dataset.version}`;
      if (!groups[key]) {
        groups[key] = {
          taskId: dataset.sourceTaskId,
          taskName: dataset.sourceTask.name,
          version: dataset.version,
          datasets: [],
          createdAt: dataset.createdAt,
          totalFileSize: 0,
          avgExecutionTime: 0,
        };
      }
      groups[key].datasets.push(dataset);
      groups[key].totalFileSize += dataset.fileSize || 0;
      if (dataset.createdAt > groups[key].createdAt) {
        groups[key].createdAt = dataset.createdAt;
      }
    });

    // Calculate averages
    Object.values(groups).forEach(group => {
      const validExecutionTimes = group.datasets
        .filter(d => d.executionTime)
        .map(d => d.executionTime!);
      group.avgExecutionTime =
        validExecutionTimes.length > 0
          ? validExecutionTimes.reduce((sum, time) => sum + time, 0) /
            validExecutionTimes.length
          : 0;
    });

    return groups;
  }, [datasets]);

  const handleGroupSelect = (groupKey: string) => {
    setSelectedGroupKey(groupKey);
    loadSelectedGroup(datasetGroups[groupKey]);
  };

  const handleDeleteGroup = async (group: FinalizedDatasetGroup) => {
    if (
      !confirm(
        `Are you sure you want to delete all datasets from ${group.taskName} v${group.version}?`
      )
    )
      return;

    try {
      // Delete all datasets in the group
      await Promise.all(
        group.datasets.map(dataset =>
          trpc.rawDatasetService.delete.mutate({ id: dataset.id })
        )
      );
      await loadDatasets();
      if (
        selectedGroup?.taskId === group.taskId &&
        selectedGroup?.version === group.version
      ) {
        setSelectedGroupKey(null);
        setSelectedGroup(null);
        setPreview(null);
        setShowPreview(false);
      }
    } catch (error) {
      console.error('Failed to delete dataset group:', error);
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

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this finalized dataset?'))
      return;

    try {
      await trpc.rawDatasetService.delete.mutate({ id });
      await loadDatasets();
      // If the deleted dataset was part of the selected group, refresh the group
      if (selectedGroup) {
        const updatedGroup = datasetGroups[selectedGroupKey!];
        if (updatedGroup && updatedGroup.datasets.length === 0) {
          setSelectedGroupKey(null);
          setSelectedGroup(null);
        } else if (updatedGroup) {
          setSelectedGroup(updatedGroup);
        }
      }
      setPreview(null);
      setShowPreview(false);
    } catch (error) {
      console.error('Failed to delete finalized dataset:', error);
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
        {/* Sidebar - Finalized Datasets List */}
        <LeftSidebar width="lg">
          <LeftSidebarHeader>
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-semibold">Finalized Datasets</h2>
              <button
                onClick={loadDatasets}
                className="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 text-sm"
              >
                Refresh
              </button>
            </div>
          </LeftSidebarHeader>

          <LeftSidebarContent>
            {Object.keys(datasetGroups).length === 0 ? (
              <div className="text-center text-gray-500 py-8">
                <div className="text-4xl mb-2">⚡</div>
                <p className="text-sm">No finalized datasets available yet</p>
                <p className="text-xs text-gray-400 mt-1">
                  Create and execute finalize tasks to see results here
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {Object.entries(datasetGroups)
                  .sort(
                    ([, a], [, b]) =>
                      new Date(b.createdAt).getTime() -
                      new Date(a.createdAt).getTime()
                  )
                  .map(([groupKey, group]) => (
                    <DatasetCard
                      key={groupKey}
                      id={group.taskId}
                      name={`${group.taskName} v${group.version}`}
                      datasetType="finalized"
                      status="completed"
                      version={group.version}
                      tags={[]}
                      fileSize={group.totalFileSize}
                      sourceTaskName={group.taskName}
                      sourceTaskVersion={group.version}
                      createdAt={group.createdAt}
                      isSelected={selectedGroupKey === groupKey}
                      onClick={() => handleGroupSelect(groupKey)}
                    />
                  ))}
              </div>
            )}
          </LeftSidebarContent>
        </LeftSidebar>

        {/* Main Content */}
        <MainContent>
          <div className="p-4 h-full">
            {selectedGroup ? (
              <div className="bg-white rounded-lg p-6 h-full overflow-y-auto">
                {/* Group Header */}
                <div className="mb-6">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <div className="flex items-center space-x-3 mb-2">
                        <span className="text-2xl">📦</span>
                        <h1 className="text-2xl font-bold text-gray-900">
                          {selectedGroup.taskName}
                        </h1>
                        <span className="text-lg text-gray-500">
                          v{selectedGroup.version}
                        </span>
                      </div>
                      <p className="text-gray-600 mt-1">
                        {selectedGroup.datasets.length} datasets from
                        finalization task
                      </p>
                    </div>
                    <div className="flex space-x-2">
                      <button
                        onClick={() => handleDeleteGroup(selectedGroup)}
                        className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
                      >
                        Delete All
                      </button>
                    </div>
                  </div>

                  {/* Group Summary */}
                  <div className="bg-green-50 p-3 rounded mb-4">
                    <h3 className="text-sm font-medium text-green-900 mb-1">
                      Dataset Group Summary
                    </h3>
                    <div className="text-sm text-green-700 space-y-1">
                      <div>Total datasets: {selectedGroup.datasets.length}</div>
                      <div>
                        Total file size:{' '}
                        {formatFileSize(selectedGroup.totalFileSize)}
                      </div>
                      {selectedGroup.avgExecutionTime > 0 && (
                        <div>
                          Average execution time:{' '}
                          {formatExecutionTime(selectedGroup.avgExecutionTime)}
                        </div>
                      )}
                      <div>
                        Created:{' '}
                        {new Date(selectedGroup.createdAt).toLocaleString()}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Individual Datasets */}
                <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-gray-900">
                    Individual Datasets
                  </h3>
                  {selectedGroup.datasets
                    .sort((a, b) => {
                      // Sort by dataset type: train, validation, test
                      const getType = (name: string) => {
                        if (name.includes('_train_')) return 0;
                        if (name.includes('_validation_')) return 1;
                        if (name.includes('_test_')) return 2;
                        return 3;
                      };
                      return getType(a.name) - getType(b.name);
                    })
                    .map(dataset => (
                      <div
                        key={dataset.id}
                        className="bg-gray-50 p-4 rounded-lg"
                      >
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <div className="flex items-center space-x-2 mb-1">
                              <span className="text-lg">
                                {dataset.name.includes('_train_')
                                  ? '🎯'
                                  : dataset.name.includes('_validation_')
                                    ? '🔍'
                                    : dataset.name.includes('_test_')
                                      ? '✅'
                                      : '📊'}
                              </span>
                              <h4 className="font-medium text-gray-900">
                                {dataset.name}
                              </h4>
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
                            <p className="text-sm text-gray-600">
                              {dataset.description}
                            </p>
                          </div>
                          <div className="flex space-x-2">
                            <button
                              onClick={() => loadPreview(dataset.id)}
                              disabled={isLoading}
                              className="px-3 py-1 bg-blue-500 text-white rounded text-sm hover:bg-blue-600 disabled:bg-gray-300"
                            >
                              Preview
                            </button>
                            <button
                              onClick={() => handleDelete(dataset.id)}
                              className="px-3 py-1 bg-red-500 text-white rounded text-sm hover:bg-red-600"
                            >
                              Delete
                            </button>
                          </div>
                        </div>

                        {/* Dataset metadata */}
                        <div className="grid grid-cols-2 gap-4 text-sm">
                          <div>
                            <span className="text-gray-500">File size: </span>
                            <span className="text-gray-900">
                              {formatFileSize(dataset.fileSize)}
                            </span>
                          </div>
                          {dataset.executionTime && (
                            <div>
                              <span className="text-gray-500">
                                Execution time:{' '}
                              </span>
                              <span className="text-gray-900">
                                {formatExecutionTime(dataset.executionTime)}
                              </span>
                            </div>
                          )}
                          {dataset.metadata && (
                            <>
                              {dataset.metadata.rows && (
                                <div>
                                  <span className="text-gray-500">Rows: </span>
                                  <span className="text-gray-900">
                                    {String(dataset.metadata.rows)}
                                  </span>
                                </div>
                              )}
                              {dataset.metadata.columns && (
                                <div>
                                  <span className="text-gray-500">
                                    Columns:{' '}
                                  </span>
                                  <span className="text-gray-900">
                                    {String(dataset.metadata.columns)}
                                  </span>
                                </div>
                              )}
                            </>
                          )}
                        </div>

                        {/* Tags */}
                        {dataset.tags && dataset.tags.length > 0 && (
                          <div className="mt-3">
                            <div className="flex flex-wrap gap-1">
                              {dataset.tags.map(tag => (
                                <span
                                  key={tag}
                                  className="px-2 py-1 text-xs bg-blue-100 text-blue-800 rounded"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                </div>

                {/* Preview Section */}
                {showPreview && preview && (
                  <div className="mt-6">
                    <div className="bg-gray-50 p-4 rounded-lg">
                      <div className="flex justify-between items-center mb-3">
                        <h3 className="text-lg font-semibold">Data Preview</h3>
                        <button
                          onClick={() => setShowPreview(false)}
                          className="text-gray-500 hover:text-gray-700"
                        >
                          ✕
                        </button>
                      </div>
                      <pre className="text-xs overflow-auto max-h-64 bg-white p-3 rounded border">
                        {typeof preview === 'string'
                          ? preview
                          : JSON.stringify(preview, null, 2)}
                      </pre>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-center h-full">
                <div className="text-center text-gray-500">
                  <div className="text-6xl mb-4">📦</div>
                  <p className="text-lg mb-2">
                    Select a finalized dataset group
                  </p>
                  <p className="text-sm">
                    Choose a group from the sidebar to view detailed information
                    about the train/validation/test datasets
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
