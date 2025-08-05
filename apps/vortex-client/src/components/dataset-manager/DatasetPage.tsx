import React, { useState, useEffect } from 'react';
import { trpc } from '../../api';
import { MainContainer } from '../common/layout/MainContainer';
import { MainContent } from '../common/layout/MainContent';
import { DatasetList, RawDataset } from './DatasetList';
import { DatasetPreviewTabs } from './dataset-preview/DatasetPreviewTabs';
import { DatasetPreviewTab } from './dataset-preview/DatasetPreviewTab';
import { DatasetSchemaTab } from './dataset-preview/DatasetSchemaTab';
import { LeftSidebar } from '../common/layout/LeftSidebar';
import { LeftSidebarHeader } from '../common/layout/LeftSidebarHeader';
import { LeftSidebarContent } from '../common/layout/LeftSidebarContent';

export const DatasetPage: React.FC = () => {
  const [datasets, setDatasets] = useState<RawDataset[]>([]);
  const [selectedDataset, setSelectedDataset] = useState<RawDataset | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'schema' | 'preview'>('schema');
  const [previewData, setPreviewData] = useState<{
    data?: Array<Record<string, unknown>>;
    summary?: { total_rows?: number; columns?: number };
  } | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  // Load datasets on component mount
  useEffect(() => {
    const loadDatasets = async () => {
      try {
        setIsLoading(true);
        const list = await trpc.rawDatasetService.list.query();
        setDatasets(list as RawDataset[]);
      } catch (error) {
        console.error('Failed to load datasets:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadDatasets();
  }, []);

  const handleDatasetSelect = async (dataset: RawDataset) => {
    try {
      setIsLoading(true);
      const fullDataset = await trpc.rawDatasetService.getById.query({
        id: dataset.id,
      });
      setSelectedDataset(fullDataset as RawDataset);
      // Reset preview data when switching datasets
      setPreviewData(null);
      setPreviewError(null);

      // If preview tab is currently active, load preview data for the new dataset
      if (activeTab === 'preview') {
        loadPreviewData(dataset.id);
      }
    } catch (error) {
      console.error('Failed to load dataset details:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadPreviewData = async (datasetId: number) => {
    if (isLoadingPreview) return; // Prevent multiple simultaneous requests

    setIsLoadingPreview(true);
    setPreviewError(null);

    try {
      const data = await trpc.rawDatasetService.getPreview.query({
        id: datasetId,
        lines: 10, // Load top 10 rows as requested
      });

      console.log('Raw preview data received:', data);

      // Process the raw data based on format
      const processedData = processPreviewData(data);
      console.log('Processed preview data:', processedData);

      setPreviewData(processedData);
    } catch (error) {
      console.error('Failed to load dataset preview:', error);
      setPreviewError(
        error instanceof Error ? error.message : 'Failed to load preview'
      );
    } finally {
      setIsLoadingPreview(false);
    }
  };

  // Helper function to process raw preview data into expected format
  const processPreviewData = (
    rawData: unknown
  ): {
    data?: Array<Record<string, unknown>>;
    summary?: { total_rows?: number; columns?: number };
  } => {
    try {
      // If data is already in the expected format
      if (rawData && typeof rawData === 'object' && 'data' in rawData) {
        return rawData as {
          data?: Array<Record<string, unknown>>;
          summary?: { total_rows?: number; columns?: number };
        };
      }

      // If data is a JSON array (for JSON format datasets)
      if (Array.isArray(rawData)) {
        return {
          data: rawData as Array<Record<string, unknown>>,
          summary: {
            total_rows: rawData.length,
            columns: rawData.length > 0 ? Object.keys(rawData[0]).length : 0,
          },
        };
      }

      // If data is a CSV string, parse it
      if (typeof rawData === 'string') {
        const lines = rawData.trim().split('\n');
        if (lines.length > 1) {
          const headers = lines[0].split(',').map(h => h.trim());
          const dataRows = lines.slice(1).map(line => {
            const values = line.split(',').map(v => v.trim());
            const row: Record<string, unknown> = {};
            headers.forEach((header, index) => {
              row[header] = values[index] || '';
            });
            return row;
          });

          return {
            data: dataRows,
            summary: {
              total_rows: dataRows.length,
              columns: headers.length,
            },
          };
        }
      }

      // If we can't process the data, return empty
      return { data: [] };
    } catch (error) {
      console.error('Error processing preview data:', error);
      return { data: [] };
    }
  };

  // Load preview data when preview tab is activated
  const handleTabChange = (newTab: 'schema' | 'preview') => {
    setActiveTab(newTab);
    if (
      newTab === 'preview' &&
      selectedDataset &&
      !previewData &&
      !isLoadingPreview &&
      !previewError
    ) {
      loadPreviewData(selectedDataset.id);
    }
  };

  return (
    <MainContainer>
      <LeftSidebar width="lg">
        <LeftSidebarHeader>
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-semibold text-gray-900">Datasets</h2>
            {isLoading && (
              <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            )}
          </div>
        </LeftSidebarHeader>

        <LeftSidebarContent>
          <DatasetList
            datasets={datasets}
            selectedDataset={selectedDataset}
            onDatasetSelect={handleDatasetSelect}
            isLoading={isLoading}
          />
        </LeftSidebarContent>
      </LeftSidebar>

      {/* Dataset Details - Main Content Area */}
      <MainContent>
        {selectedDataset ? (
          <div className="h-full overflow-y-auto">
            <div className="bg-white m-6 rounded-lg border border-gray-200 p-6">
              <div className="mb-6">
                <h2 className="text-2xl font-bold text-gray-900 mb-2">
                  {selectedDataset.name}
                </h2>
                <p className="text-gray-600 mb-4">
                  {selectedDataset.description}
                </p>

                <div className="flex flex-wrap gap-2 mb-4">
                  {selectedDataset.tags &&
                    selectedDataset.tags.map(tag => (
                      <span
                        key={tag}
                        className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm"
                      >
                        {tag}
                      </span>
                    ))}
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                  <div>
                    <span className="font-medium text-gray-500">Status:</span>
                    <span
                      className={`ml-2 px-2 py-1 rounded-full text-xs ${
                        selectedDataset.status === 'completed'
                          ? 'bg-green-100 text-green-800'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {selectedDataset.status}
                    </span>
                  </div>
                  <div>
                    <span className="font-medium text-gray-500">Created:</span>
                    <span className="ml-2 text-gray-900">
                      {new Date(selectedDataset.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  {selectedDataset.executionTime && (
                    <div>
                      <span className="font-medium text-gray-500">
                        Runtime:
                      </span>
                      <span className="ml-2 text-gray-900">
                        {selectedDataset.executionTime}ms
                      </span>
                    </div>
                  )}
                  {selectedDataset.fileSize && (
                    <div>
                      <span className="font-medium text-gray-500">
                        File Size:
                      </span>
                      <span className="ml-2 text-gray-900">
                        {(selectedDataset.fileSize / 1024 / 1024).toFixed(2)} MB
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {selectedDataset.error && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold text-red-700 mb-2">
                    Error
                  </h3>
                  <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                    <pre className="text-sm text-red-700 whitespace-pre-wrap overflow-auto">
                      {selectedDataset.error}
                    </pre>
                  </div>
                </div>
              )}

              {selectedDataset.executionOutput && selectedDataset.executionOutput.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold text-gray-700 mb-2">
                    Execution Output
                  </h3>
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <pre className="text-sm text-gray-700 whitespace-pre-wrap overflow-auto">
                      {selectedDataset.executionOutput.join('\n')}
                    </pre>
                  </div>
                </div>
              )}

              {selectedDataset.filePath && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold text-gray-700 mb-2">
                    Dataset File
                  </h3>
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <p className="text-sm text-gray-700">
                      <span className="font-medium">File Path:</span>{' '}
                      {selectedDataset.filePath}
                    </p>
                    {selectedDataset.format && (
                      <p className="text-sm text-gray-700 mt-1">
                        <span className="font-medium">Format:</span>{' '}
                        {selectedDataset.format}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {selectedDataset.schema && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold text-gray-700 mb-4">
                    Dataset Details
                  </h3>

                  {/* Tabs Navigation */}
                  <DatasetPreviewTabs
                    activeTab={activeTab}
                    onTabChange={handleTabChange}
                  />

                  {/* Tab Content */}
                  <div className="mt-4">
                    {activeTab === 'schema' && selectedDataset.schema && (
                      <DatasetSchemaTab
                        schema={selectedDataset.schema} // Pass the schema directly
                      />
                    )}
                    {activeTab === 'preview' && (
                      <div>
                        {isLoadingPreview && (
                          <div className="flex items-center justify-center py-8">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                            <span className="ml-2 text-gray-600">
                              Loading preview...
                            </span>
                          </div>
                        )}

                        {previewError && (
                          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                            <div className="flex">
                              <div className="flex-shrink-0">
                                <svg
                                  className="h-5 w-5 text-red-400"
                                  fill="currentColor"
                                  viewBox="0 0 20 20"
                                >
                                  <path
                                    fillRule="evenodd"
                                    d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                                    clipRule="evenodd"
                                  />
                                </svg>
                              </div>
                              <div className="ml-3">
                                <h3 className="text-sm font-medium text-red-800">
                                  Error loading preview
                                </h3>
                                <p className="text-sm text-red-700 mt-1">
                                  {previewError}
                                </p>
                              </div>
                            </div>
                          </div>
                        )}

                        {previewData && !isLoadingPreview && !previewError && (
                          <DatasetPreviewTab data={previewData.data} />
                        )}

                        {!previewData && !isLoadingPreview && !previewError && (
                          <div className="text-center py-8">
                            <div className="text-gray-400 text-4xl mb-4">
                              📊
                            </div>
                            <h3 className="text-lg font-medium text-gray-400 mb-2">
                              Click to load preview
                            </h3>
                            <p className="text-gray-500">
                              Preview data will load when you select this tab.
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="h-full flex items-center justify-center">
            <div className="text-center">
              <div className="text-gray-400 mb-4">
                <svg
                  className="mx-auto h-12 w-12"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">
                No Dataset Selected
              </h3>
              <p className="text-gray-500">
                Select a dataset from the list to view its details
              </p>
            </div>
          </div>
        )}
      </MainContent>
    </MainContainer>
  );
};
