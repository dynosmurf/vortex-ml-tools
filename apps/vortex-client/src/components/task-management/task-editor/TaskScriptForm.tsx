import React, { useCallback, useEffect, useRef, useState } from 'react';
import { DatasetTask } from './TaskEditor';
import { PythonEditor } from '../../common/code-editor/PythonEditor';
import { Panel } from '../../common/layout/Panel';
import { PanelHeader } from '../../common/layout/PanelHeader'
import { PanelContent } from '../../common/layout/PanelContent'
import { PanelFooter } from '../../common/layout/PanelFooter'
import { trpc } from '../../../api';

interface TaskScriptFormProps {
  script: string;
  task: DatasetTask | null;
  canEdit: boolean;
  onChange: (script: string) => void;
  onTaskStatusChange?: (taskId: number, status: 'draft' | 'executing' | 'completed' | 'error' | 'frozen', executionOutput?: string[]) => void;
}

export const TaskScriptForm: React.FC<TaskScriptFormProps> = ({
  script,
  task,
  canEdit,
  onChange,
  onTaskStatusChange,
}) => {
  const outputRef = useRef<HTMLDivElement>(null);
  const statusChangeRef = useRef(onTaskStatusChange);

  // Update the ref when the callback changes
  statusChangeRef.current = onTaskStatusChange;

  // Real-time execution state
  const [realtimeOutput, setRealtimeOutput] = useState<string[]>(task?.executionOutput || []);
  const [realtimeStatus, setRealtimeStatus] = useState<string | null>(task?.status || null);
  const [realtimeError, setRealtimeError] = useState<string | null>(task?.error || null);
  const [currentExecutionId, setCurrentExecutionId] = useState<string>('');

  // Initialize real-time state from task data
  useEffect(() => {
    if (task) {
      setRealtimeOutput(task.executionOutput || []);
      setRealtimeStatus(task.status);
      setRealtimeError(task.error);
    }
  }, [task?.id]); // Only reset when task ID changes

  // Subscription for real-time execution updates
  useEffect(() => {
    if (!task?.id) {
      return;
    }

    console.log('🔔 Starting subscription for task:', task.id, 'status:', task?.status);

    // Try to subscribe with error handling
    let subscription: { unsubscribe: () => void } | null = null;
    
    try {
      subscription = trpc.datasetTaskService.onExecutionUpdate.subscribe(
        { taskId: task.id },
        {
          onData: (data) => {
            console.log('📡 Received execution update:', data);
            
            // Clear output when we receive the first status update of a new execution
            if (data.type === 'status' && data.data.status === 'executing') {
              const executionId = data.timestamp.toISOString();
              if (currentExecutionId !== executionId) {
                console.log('🧹 Clearing console output for new execution:', executionId);
                setRealtimeOutput([]);
                setRealtimeError(null);
                setCurrentExecutionId(executionId);
              }
            }
            
            switch (data.type) {
              case 'status':
                console.log('📊 Status update:', data.data.status);
                setRealtimeStatus(data.data.status || null);
                if (data.data.status && statusChangeRef.current) {
                  statusChangeRef.current(task.id, data.data.status);
                }
                break;
                
              case 'output':
                if (data.data.output) {
                  console.log('📄 Output update:', data.data.output);
                  setRealtimeOutput(prev => [...prev, data.data.output!]);
                }
                break;
                
              case 'error':
                console.log('❌ Error update:', data.data.error);
                setRealtimeError(data.data.error || null);
                setRealtimeStatus('error');
                if (statusChangeRef.current) {
                  statusChangeRef.current(task.id, 'error');
                }
                break;
                
              case 'completed':
                console.log('✅ Completion update');
                setRealtimeStatus('completed');
                setRealtimeOutput(prev => {
                  const newOutput = [...prev, '✅ Task completed successfully'];
                  if (statusChangeRef.current) {
                    statusChangeRef.current(task.id, 'completed', newOutput);
                  }
                  return newOutput;
                });
                break;
            }
          },
          onError: (error) => {
            console.error('❌ Subscription error:', error);
          },
        }
      );
    } catch (error) {
      console.error('❌ Failed to create subscription:', error);
    }

    return () => {
      if (subscription) {
        console.log('🔕 Unsubscribing from task:', task.id);
        subscription.unsubscribe();
      }
    };
  }, [task?.id, onTaskStatusChange]); // Only reset when task ID changes

  // Auto-scroll to bottom when output updates
  useEffect(() => {
    if (outputRef.current && realtimeOutput.length > 0) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [realtimeOutput]);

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
      {/* Script Editor - Left Panel */}
      <Panel size="lg">
        <PanelHeader>
          <div>
            <h3 className="text-lg font-medium text-gray-900">Python Script</h3>
            <p className="text-sm text-gray-600 mt-1">
              Write your task script using the Task API
            </p>
          </div>
        </PanelHeader>
        <PanelContent padding="none" scrollable={false}>
          <PythonEditor
            value={script}
            onChange={onChange}
            disabled={!canEdit}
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
        </PanelContent>
      </Panel>

      {/* Console Output - Right Panel */}
      <Panel size="lg">
        <PanelHeader>
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-medium text-gray-900">Execution Console</h3>
              <p className="text-sm text-gray-600 mt-1">
                Real-time output from script execution
              </p>
            </div>
            {task && (
              <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(realtimeStatus || task.status)}`}>
                {(realtimeStatus || task.status) === 'executing' && (
                  <svg className="animate-spin -ml-1 mr-2 h-3 w-3 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                )}
                {(realtimeStatus || task.status).charAt(0).toUpperCase() + (realtimeStatus || task.status).slice(1)}
              </span>
            )}
          </div>
        </PanelHeader>
        <PanelContent padding="none">
          {(realtimeOutput.length > 0 || realtimeError || realtimeStatus === 'executing') ? (
            <div 
              ref={outputRef}
              className="h-full overflow-auto bg-gray-900 text-green-400 font-mono text-sm p-4"
              style={{ 
                fontFamily: 'Menlo, Monaco, "Courier New", monospace',
                backgroundColor: '#1a1a1a',
                color: '#00ff00'
              }}
            >
              {realtimeOutput.length > 0 && (
                <div className="space-y-1">
                  <div className="text-cyan-400 font-bold">
                    $ Executing Task: {task?.name || 'Unknown Task'}
                  </div>
                  <div className="text-gray-400">
                    =====================================
                  </div>
                  {realtimeOutput.map((line, index) => (
                    <div key={index}>
                      {formatOutput(line)}
                    </div>
                  ))}
                </div>
              )}
              
              {realtimeStatus === 'executing' && realtimeOutput.length === 0 && (
                <div className="space-y-1">
                  <div className="text-cyan-400 font-bold">
                    $ Executing Task: {task?.name || 'Unknown Task'}
                  </div>
                  <div className="text-gray-400">
                    =====================================
                  </div>
                  <div className="text-cyan-400">
                    🔄 Starting execution...
                  </div>
                </div>
              )}
              
              {realtimeError && (
                <div className="mt-4 border-t border-red-600 pt-4">
                  <div className="text-red-400 font-bold mb-2">
                    ❌ Execution Error:
                  </div>
                  <div className="text-red-300 whitespace-pre-wrap">
                    {realtimeError}
                  </div>
                </div>
              )}
              
              {realtimeStatus === 'executing' && (
                <div className="mt-2 text-cyan-400 flex items-center">
                  <div className="animate-pulse">⚡ Executing...</div>
                  <div className="ml-2 animate-bounce">|</div>
                </div>
              )}
              
              {realtimeStatus === 'completed' && realtimeOutput.length > 0 && (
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
                  {(realtimeStatus || task?.status) === 'draft' 
                    ? 'Click "Execute" to run this script and see real-time output here'
                    : 'No execution output available'
                  }
                </p>
              </div>
            </div>
          )}
        </PanelContent>
        
        {/* Generated Datasets Footer */}
        {task?.generatedDatasets && task.generatedDatasets.length > 0 && (
          <PanelFooter className="bg-green-50">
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
                  <div className="flex items-center space-x-2">
                    <div className="text-gray-500">
                      {new Date(dataset.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </PanelFooter>
        )}
      </Panel>

      {/* TODO: Link to preview */}
  
    </div>
  );
};
