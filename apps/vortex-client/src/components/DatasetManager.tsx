import React, { useState, useEffect } from 'react';
import { trpc } from '../api';
import { MainContainer, MainContent } from './layout';
import { DatasetList, type RawDataset } from './dataset-manager';

const DatasetManager: React.FC = () => {
  const [datasets, setDatasets] = useState<RawDataset[]>([]);
  const [selectedDataset, setSelectedDataset] = useState<RawDataset | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(false);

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
    } catch (error) {
      console.error('Failed to load dataset details:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <MainContainer>
      <div className="flex h-full">
        <DatasetList
          datasets={datasets}
          selectedDataset={selectedDataset}
          onDatasetSelect={handleDatasetSelect}
          isLoading={isLoading}
        />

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
                    {selectedDataset.tags.map(tag => (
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
                      <span className="font-medium text-gray-500">
                        Created:
                      </span>
                      <span className="ml-2 text-gray-900">
                        {new Date(
                          selectedDataset.createdAt
                        ).toLocaleDateString()}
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
                          {(selectedDataset.fileSize / 1024 / 1024).toFixed(2)}{' '}
                          MB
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

                {selectedDataset.executionOutput && (
                  <div className="mb-6">
                    <h3 className="text-lg font-semibold text-gray-700 mb-2">
                      Execution Output
                    </h3>
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                      <pre className="text-sm text-gray-700 whitespace-pre-wrap overflow-auto">
                        {selectedDataset.executionOutput}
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
                    <h3 className="text-lg font-semibold text-gray-700 mb-2">
                      Schema
                    </h3>
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-sm">
                        {Object.entries(selectedDataset.schema).map(
                          ([column, type]) => (
                            <div key={column} className="flex justify-between">
                              <span className="font-medium text-gray-700">
                                {column}:
                              </span>
                              <span className="text-gray-600">{type}</span>
                            </div>
                          )
                        )}
                      </div>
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
      </div>
    </MainContainer>
  );
};

export default DatasetManager;
