import React, { useEffect, useRef } from 'react';
import { DatasetTask } from '../UnifiedDatasetTaskManager';

interface ScriptTabProps {
  script: string;
  task: DatasetTask | null;
  canEdit: boolean;
  onChange: (script: string) => void;
}

export const ScriptTab: React.FC<ScriptTabProps> = ({
  script,
  task,
  canEdit,
  onChange,
}) => {
  const outputRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom when output updates
  useEffect(() => {
    if (outputRef.current && task?.executionOutput) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [task?.executionOutput]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'draft': return 'bg-gray-100 text-gray-800';
      case 'executing': return 'bg-blue-100 text-blue-800';
      case 'completed': return 'bg-green-100 text-green-800';
      case 'frozen': return 'bg-purple-100 text-purple-800';
      case 'error': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const formatOutput = (output: string) => {
    return output.split('\n').map((line, index) => {
      let className = 'text-gray-300';
      let prefix = '';
      
      if (line.startsWith('[STATUS]')) {
        className = 'text-cyan-400 font-medium';
        prefix = '🔄 ';
      } else if (line.startsWith('[ERROR]')) {
        className = 'text-red-400';
        prefix = '❌ ';
      } else if (line.trim().length > 0) {
        className = 'text-green-400';
        prefix = '   ';
      }
      
      return (
        <div key={index} className={className}>
          {prefix}{line.replace(/^\[STATUS\]\s*/, '').replace(/^\[ERROR\]\s*/, '')}
        </div>
      );
    });
  };

  return (
    <div className="h-full flex">
      {/* Script Editor - Left Side */}
      <div className="w-1/2 border-r border-gray-200 flex flex-col">
        <div className="p-4 border-b border-gray-200 bg-gray-50">
          <h3 className="text-lg font-medium text-gray-900">Python Script</h3>
          <p className="text-sm text-gray-600 mt-1">
            Write your task script using the Task API
          </p>
        </div>
        <div className="flex-1 p-4">
          <textarea
            value={script}
            onChange={(e) => onChange(e.target.value)}
            disabled={!canEdit}
            className="w-full h-full p-4 font-mono text-sm border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100 resize-none"
            placeholder={`# Example script using the Task API:
import pandas as pd

# Access input datasets
for input_dataset in task.inputs:
    print(f"Input: {input_dataset.name} - Shape: {input_dataset.data.shape}")

# Create your dataset
df = pd.DataFrame({
    'column1': [1, 2, 3],
    'column2': ['a', 'b', 'c']
})

# Create and output the result
result = RawDataset(
    name="My Generated Dataset",
    description="Description of the generated dataset",
    data=df,
    format="csv",
    tags=["generated", "example"]
)

# Output the dataset
task.output(result)
print("Task completed successfully!")`}
          />
        </div>
      </div>

      {/* Console Output - Right Side */}
      <div className="w-1/2 flex flex-col">
        <div className="p-4 border-b border-gray-200 bg-gray-50">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-medium text-gray-900">Execution Console</h3>
            {task && (
              <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(task.status)}`}>
                {task.status === 'executing' && (
                  <svg className="animate-spin -ml-1 mr-2 h-3 w-3 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                )}
                {task.status.charAt(0).toUpperCase() + task.status.slice(1)}
              </span>
            )}
          </div>
          <p className="text-sm text-gray-600 mt-1">
            Real-time output from script execution
          </p>
        </div>
        
        <div className="flex-1 overflow-hidden">
          {task?.executionOutput || task?.error || task?.status === 'executing' ? (
            <div 
              ref={outputRef}
              className="h-full overflow-auto bg-gray-900 text-green-400 font-mono text-sm p-4"
              style={{ 
                fontFamily: 'Menlo, Monaco, "Courier New", monospace',
                backgroundColor: '#1a1a1a',
                color: '#00ff00'
              }}
            >
              {task.executionOutput && task.executionOutput.trim() && (
                <div className="space-y-1">
                  <div className="text-cyan-400 font-bold">
                    $ Executing Task: {task.name}
                  </div>
                  <div className="text-gray-400">
                    =====================================
                  </div>
                  {formatOutput(task.executionOutput)}
                </div>
              )}
              
              {task.status === 'executing' && (!task.executionOutput || !task.executionOutput.trim()) && (
                <div className="space-y-1">
                  <div className="text-cyan-400 font-bold">
                    $ Executing Task: {task.name}
                  </div>
                  <div className="text-gray-400">
                    =====================================
                  </div>
                  <div className="text-cyan-400">
                    🔄 Starting execution...
                  </div>
                </div>
              )}
              
              {task.error && (
                <div className="mt-4 border-t border-red-600 pt-4">
                  <div className="text-red-400 font-bold mb-2">
                    ❌ Execution Error:
                  </div>
                  <div className="text-red-300 whitespace-pre-wrap">
                    {task.error}
                  </div>
                </div>
              )}
              
              {task.status === 'executing' && (
                <div className="mt-2 text-cyan-400 flex items-center">
                  <div className="animate-pulse">⚡ Executing...</div>
                  <div className="ml-2 animate-bounce">|</div>
                </div>
              )}
              
              {task.status === 'frozen' && task.executionOutput && (
                <div className="mt-4 text-green-400 font-bold">
                  ✅ Task completed successfully
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-center h-full bg-gray-900">
              <div className="text-center">
                <div className="text-gray-500 text-4xl mb-4">🖥️</div>
                <h3 className="text-lg font-medium text-gray-400 mb-2">No output yet</h3>
                <p className="text-gray-500">
                  {task?.status === 'draft' 
                    ? 'Click "Execute" to run this script and see real-time output here'
                    : 'No execution output available'
                  }
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Generated Datasets */}
        {task?.generatedDatasets && task.generatedDatasets.length > 0 && (
          <div className="border-t border-gray-200 bg-green-50 p-3">
            <h4 className="text-sm font-medium text-green-800 mb-2">
              📊 Generated Datasets ({task.generatedDatasets.length})
            </h4>
            <div className="space-y-1">
              {task.generatedDatasets.map((dataset) => (
                <div key={dataset.id} className="flex items-center justify-between bg-white rounded px-2 py-1 border border-green-200 text-xs">
                  <div className="flex items-center space-x-2">
                    <span className="font-medium text-gray-900">{dataset.name}</span>
                    <span className={`inline-flex px-1 py-0.5 text-xs font-medium rounded ${
                      dataset.status === 'completed' 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {dataset.status}
                    </span>
                  </div>
                  <div className="text-gray-500">
                    {new Date(dataset.createdAt).toLocaleDateString()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
