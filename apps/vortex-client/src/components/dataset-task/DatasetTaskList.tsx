import React from 'react';
import { LeftSidebar, LeftSidebarHeader, LeftSidebarContent } from '../layout';
import { TaskCard } from '../cards';

export interface DatasetGenerationTask {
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
  generatedDatasets: Array<{
    id: number;
    name: string;
    status: 'completed' | 'error';
    createdAt: Date;
  }>;
  createdAt: Date;
  updatedAt: Date;
}

interface DatasetTaskListProps {
  tasks: DatasetGenerationTask[];
  selectedTaskId: number | null;
  onTaskSelect: (id: number) => void;
  onNewTask: () => void;
  getStatusBadge: (status: string) => string;
}

export const DatasetTaskList: React.FC<DatasetTaskListProps> = ({
  tasks,
  selectedTaskId,
  onTaskSelect,
  onNewTask,
  getStatusBadge,
}) => {
  return (
    <LeftSidebar width="lg">
      <LeftSidebarHeader>
        <div className="flex justify-between items-center">
          <h2 className="text-lg font-semibold">Dataset Generation Tasks</h2>
          <button
            onClick={onNewTask}
            className="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 text-sm"
          >
            New Task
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
              status={task.status}
              version={task.version}
              tags={task.tags}
              isSelected={selectedTaskId === task.id}
              isDerived={Boolean(task.frozenFromTaskId)}
              datasetCount={task.generatedDatasets.length}
              createdAt={task.createdAt}
              taskType="generation"
              onClick={onTaskSelect}
              getStatusBadge={getStatusBadge}
            />
          ))}
        </div>
      </LeftSidebarContent>
    </LeftSidebar>
  );
};
