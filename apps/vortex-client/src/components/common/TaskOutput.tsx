import React from 'react';

interface TaskData {
  status: string;
  executionOutput?: string | null;
  error?: string | null;
}

interface TaskOutputProps {
  task: TaskData | null;
  outputRef?: React.RefObject<HTMLDivElement | null>;
  getStatusBadge?: (status: string) => string;
  title?: string;
  emptyMessage?: string;
}

export const TaskOutput: React.FC<TaskOutputProps> = ({
  task,
  outputRef,
  getStatusBadge,
  title = 'Execution Output',
  emptyMessage = 'No output available. Run the task to see results.',
}) => {
  const defaultGetStatusBadge = (status: string) => {
    const colors = {
      draft: 'bg-gray-100 text-gray-800',
      executing: 'bg-blue-100 text-blue-800',
      completed: 'bg-green-100 text-green-800',
      error: 'bg-red-100 text-red-800',
      frozen: 'bg-purple-100 text-purple-800',
    };
    return colors[status as keyof typeof colors] || 'bg-gray-100 text-gray-800';
  };

  const statusBadgeClass = getStatusBadge ? getStatusBadge(task?.status || '') : defaultGetStatusBadge(task?.status || '');

  return (
    <div className="flex-1 overflow-hidden">
      <div className="h-full flex flex-col">
        <div className="p-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-medium text-gray-900">{title}</h3>
            {task && (
              <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${statusBadgeClass}`}>
                {task.status.charAt(0).toUpperCase() + task.status.slice(1)}
              </span>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-auto" ref={outputRef}>
          {task?.executionOutput || task?.error ? (
            <div className="p-4">
              {task.error ? (
                <div className="bg-red-50 border border-red-200 rounded-md p-4">
                  <h4 className="text-sm font-medium text-red-800 mb-2">Error</h4>
                  <pre className="text-sm text-red-700 whitespace-pre-wrap font-mono">
                    {task.error}
                  </pre>
                </div>
              ) : (
                <div className="bg-gray-50 border border-gray-200 rounded-md p-4">
                  <pre className="text-sm text-gray-800 whitespace-pre-wrap font-mono">
                    {task.executionOutput}
                  </pre>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <svg
                  className="mx-auto h-12 w-12 text-gray-400"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
                <h3 className="mt-2 text-sm font-medium text-gray-900">No output</h3>
                <p className="mt-1 text-sm text-gray-500">{emptyMessage}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
