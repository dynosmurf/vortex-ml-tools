import React from 'react';
import { Task } from './task-editor/TaskEditor';
import { TaskCard } from './TaskCard';

interface TaskListProps {
  tasks: Task[];
  selectedTaskId: number | null;
  onTaskSelect: (task: Task) => void;
}

export const TaskList: React.FC<TaskListProps> = ({
  tasks,
  selectedTaskId,
  onTaskSelect,
}) => {
  return (
    <div data-testid="task-list">
      {tasks.length === 0 ? (
        <div className="text-center py-12" data-testid="empty-tasks-message">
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
