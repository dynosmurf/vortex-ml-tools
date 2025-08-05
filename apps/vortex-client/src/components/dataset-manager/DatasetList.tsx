import React from 'react';
import { LeftSidebar } from '../common/layout/LeftSidebar';
import { LeftSidebarHeader } from '../common/layout/LeftSidebarHeader';
import { LeftSidebarContent } from '../common/layout/LeftSidebarContent';
import { DatasetCard } from '../shared/DatasetCard';

export interface RawDataset {
  id: number;
  name: string;
  description: string;
  tags: string[] | null;
  status: 'completed' | 'error';
  error: string | null;
  executionOutput?: string | null;
  metadata?: Record<string, unknown> | null;
  schema?: Record<string, unknown> | null;
  format?: string | null;
  filePath?: string | null;
  executionTime: number | null;
  fileSize?: number | null;
  sourceTaskId: number;
  version: number;
  previousDatasetId: number | null;
  sourceTask?: {
    id: number;
    name: string;
    version: number;
  };
  createdAt: Date;
  updatedAt: Date;
}

interface DatasetListProps {
  datasets: RawDataset[];
  selectedDataset: RawDataset | null;
  onDatasetSelect: (dataset: RawDataset) => void;
  isLoading: boolean;
}

export const DatasetList: React.FC<DatasetListProps> = ({
  datasets,
  selectedDataset,
  onDatasetSelect,
  isLoading,
}) => {
  return (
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
        <div className="space-y-3">
          {datasets.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <p>No datasets found</p>
            </div>
          ) : (
            datasets.map(dataset => (
              <DatasetCard
                key={dataset.id}
                id={dataset.id}
                name={dataset.name}
                status={dataset.status}
                version={dataset.version}
                tags={dataset.tags || undefined}
                isSelected={selectedDataset?.id === dataset.id}
                fileSize={dataset.fileSize}
                createdAt={dataset.createdAt}
                sourceTaskName={dataset.sourceTask?.name}
                sourceTaskVersion={dataset.sourceTask?.version}
                datasetType="raw"
                onClick={() => onDatasetSelect(dataset)}
              />
            ))
          )}
        </div>
      </LeftSidebarContent>
    </LeftSidebar>
  );
};
