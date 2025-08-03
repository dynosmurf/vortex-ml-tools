import React from 'react';
import { LeftSidebar, LeftSidebarHeader, LeftSidebarContent } from '../layout';
import { TaskCard } from '../cards/TaskCard';

export interface FinalizeTask {
  id: number;
  name: string;
  description: string;
  script: string;
  tags: string[];
  status: 'draft' | 'executing' | 'completed' | 'error' | 'frozen';
  error?: string | null;
  executionOutput?: string | null;
  version: number;
  frozenFromTaskId?: number | null;
  baseDatasetId: number;
  baseDataset: {
    id: number;
    name: string;
    description: string;
  };
  selectedFeatures: SelectedFeature[];
  rerunAutomatically: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface SelectedFeature {
  datasetId: number;
  datasetName: string;
  featureColumns: string[];
}

interface FinalizeTaskListProps {
  tasks: FinalizeTask[];
  selectedTaskId: number | null;
  onTaskSelect: (id: number) => void;
  onCreateNew: () => void;
}

export const FinalizeTaskList: React.FC<FinalizeTaskListProps> = ({
  tasks,
  selectedTaskId,
  onTaskSelect,
  onCreateNew,
}) => {
  return (
    <LeftSidebar width="lg">
      <LeftSidebarHeader>
        <div className="flex justify-between items-center">
          <h2 className="text-lg font-semibold">Finalize Tasks</h2>
          <button
            onClick={onCreateNew}
            className="px-3 py-1 bg-green-500 text-white rounded hover:bg-green-600 text-sm"
          >
            Create New
          </button>
        </div>
      </LeftSidebarHeader>

      <LeftSidebarContent>
        <div className="space-y-3">
          {tasks.map(task => (
            <TaskCard
              key={task.id}
              id={task.id}
              name={task.name}
              taskType="finalize"
              status={task.status}
              version={task.version}
              tags={task.tags}
              isSelected={selectedTaskId === task.id}
              createdAt={task.createdAt}
              onClick={onTaskSelect}
            />
          ))}
        </div>
      </LeftSidebarContent>
    </LeftSidebar>
  );
};
