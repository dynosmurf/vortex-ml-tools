import React from 'react';
import { FeatureTask } from '../FeatureTaskManager';
import { LeftSidebar, LeftSidebarHeader, LeftSidebarContent } from '../layout';
import { TaskCard } from '../cards';

interface FeatureTaskListProps {
  tasks: FeatureTask[];
  selectedTaskId: number | null;
  onTaskSelect: (task: FeatureTask) => void;
  onNewTask: () => void;
}

export const FeatureTaskList: React.FC<FeatureTaskListProps> = ({
  tasks,
  selectedTaskId,
  onTaskSelect,
  onNewTask,
}) => {
  return (
    <LeftSidebar width="lg">
      <LeftSidebarHeader>
        <div className="flex justify-between items-center">
          <h2 className="text-lg font-semibold text-gray-900">Feature Tasks</h2>
          <button
            onClick={onNewTask}
            className="px-3 py-1 text-sm bg-blue-500 text-white rounded hover:bg-blue-600"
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
              createdAt={task.createdAt}
              taskType="feature"
              onClick={() => onTaskSelect(task)}
            />
          ))}
        </div>
      </LeftSidebarContent>
    </LeftSidebar>
  );
};
