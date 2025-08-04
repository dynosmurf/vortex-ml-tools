import React from 'react';
import { DatasetTask } from '../task-management/TaskEditor';
import { TaskCard } from '../cards/TaskCard';

interface DatasetTaskListProps {
  tasks: DatasetTask[];
  selectedTaskId: number | null;
  onTaskSelect: (task: DatasetTask) => void;
}

export const DatasetTaskList: React.FC<DatasetTaskListProps> = ({
  tasks,
  selectedTaskId,
  onTaskSelect,
}) => {
  return (
    <div>
      {tasks.length === 0 ? (
        <div className="text-center py-12">
          <div className="text-gray-500 text-lg mb-4">
            No dataset tasks found
          </div>
        </div>
      ) : (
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
              datasetCount={task.generatedDatasets?.length || 0}
              createdAt={task.createdAt}
              onClick={id => {
                const selectedTask = tasks.find(t => t.id === id);
                if (selectedTask) {
                  onTaskSelect(selectedTask);
                }
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
};
