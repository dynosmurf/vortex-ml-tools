import React from 'react';
import { DatasetCard } from '../shared/DatasetCard';

export interface Dataset {
  id: number;
  name: string;
  description: string;
  tags: string[] | null;
  status: 'completed' | 'error';
  error: string | null;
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
  datasets: Dataset[];
  selectedDataset: Dataset | null;
  onDatasetSelect: (dataset: Dataset) => void;
  isLoading: boolean;
}

export const DatasetList: React.FC<DatasetListProps> = ({
  datasets,
  selectedDataset,
  onDatasetSelect,
}) => {
  return (

        <div className="space-y-3" data-testid="dataset-list">
          {datasets.length === 0 ? (
            <div className="text-center py-8 text-gray-500" data-testid="empty-datasets-message">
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

  );
};
