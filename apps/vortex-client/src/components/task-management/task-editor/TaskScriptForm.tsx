import React, { useEffect, useRef, useState } from 'react';
import { Task } from './TaskEditor';
import { PythonEditor } from '../../common/code-editor/PythonEditor';
import { Panel } from '../../common/layout/Panel';
import { PanelHeader } from '../../common/layout/PanelHeader'
import { PanelContent } from '../../common/layout/PanelContent'
import { PanelFooter } from '../../common/layout/PanelFooter'
import { trpc } from '../../../api';

interface TaskScriptFormProps {
  script: string;
  task: Task | null;
  canEdit: boolean;
  onChange: (script: string) => void;
  onTaskStatusChange?: (taskId: number, status: 'draft' | 'executing' | 'completed' | 'error' | 'frozen') => void;
  runId?: number | null;
  onRunIdClear?: () => void;
}

export const TaskScriptForm: React.FC<TaskScriptFormProps> = ({
  script,
  task,
  canEdit,
  onChange,
  onTaskStatusChange,
  runId,
  onRunIdClear,
}) => {
  const outputRef = useRef<HTMLDivElement>(null);
  const statusChangeRef = useRef(onTaskStatusChange);

  // Update the ref when the callback changes
  statusChangeRef.current = onTaskStatusChange;

  // Real-time execution state
  const [realtimeOutput, setRealtimeOutput] = useState<string[]>([]);
  const [realtimeStatus, setRealtimeStatus] = useState<string | null>(task?.status || null);
  const [realtimeError, setRealtimeError] = useState<string | null>(task?.error || null);
  const [loadingHistoricalOutput, setLoadingHistoricalOutput] = useState(false);
  const [historicalOutput, setHistoricalOutput] = useState<string[]>([]);

  useEffect(() => {
    (async () => {
      // The run id passed from the parent is the runId of a currently executing run
      if (task && !runId) {
        setLoadingHistoricalOutput(true)
        console.log("Loading historical output for task:", task.id);
        const lastRun = await trpc.runService.getLatestRun.query({
          sourceType: 'task',
          sourceId: task.id,
        });
        if (lastRun && ['completed', 'error', 'cancelled'].includes(lastRun.status)) {
          console.log("Found last run for task:", lastRun.id);
          const runOutput = await trpc.runService.getRunOutput.query({
            runId: lastRun.id
          })
          console.log("Loaded historical output for run:", runOutput);
          if (!runOutput) {
            throw new Error(`No run found for provided run id: ${lastRun.id}`)
          }
          // TODO: pretty sure this setup causes a race condition if tasks are changed quickly
          // will fix this later by using the react-query integration
          setHistoricalOutput(runOutput.combined)
          setLoadingHistoricalOutput(false)
        } 
      }
    })()
  }, [task, runId])  // Include full task object to properly track changes


  // Subscribe to run output if runId is present
  useEffect(() => {
    if (!runId) return;
    let unsub: (() => void) | null = null;
    setRealtimeOutput([]);
    setRealtimeError(null);
    setRealtimeStatus('executing');

    try {
      const subscription = trpc.runService.onRunUpdate.subscribe(
        { runId },
        {
          onData: (data) => {
            console.log('📡 Received run event:', data);
            
            // Handle different event types
            switch (data.type) {
              case 'status':
                // Handle output status events (starting/stopping)
                if (data.eventType === 'run.output.status') {
                  console.log('Status update:', data.data.status);
                }
                break;
                
              case 'output':
                // Handle stdout/stderr output
                if (data.eventType === 'run.output.stdout' && data.data.line) {
                  setRealtimeOutput(prev => [...prev, data.data.line]);
                } else if (data.eventType === 'run.output.stderr' && data.data.line) {
                  setRealtimeOutput(prev => [...prev, `[ERROR] ${data.data.line}`]);
                }
                break;
                
              case 'run_event':
                // Handle run lifecycle events
                if (data.eventType === 'run.execution_start') {
                  setRealtimeStatus('executing');
                  console.log('🚀 Run execution started');
                } else if (data.eventType === 'run.execution_finish') {
                  const run = data.data.run;
                  if (run) {
                    setRealtimeStatus(run.status);
                    console.log('🏁 Run execution finished with status:', run.status);
                    
                    // Notify parent of task status change
                    if (statusChangeRef.current && task) {
                      // Map run status to task status
                      let taskStatus: 'draft' | 'executing' | 'completed' | 'error' | 'frozen';
                      switch (run.status) {
                        case 'completed':
                          taskStatus = 'completed';
                          break;
                        case 'error':
                          taskStatus = 'error';
                          if (run.errorMessage) {
                            setRealtimeError(run.errorMessage);
                          }
                          break;
                        case 'cancelled':
                          taskStatus = 'draft';
                          break;
                        default:
                          taskStatus = 'executing';
                      }
                      statusChangeRef.current(task.id, taskStatus);
                    }
                    
                    // Clear runId after completion
                    if (onRunIdClear && ['completed', 'error', 'cancelled'].includes(run.status)) {
                      onRunIdClear();
                    }
                  }
                }
                break;
                
              case 'error':
                // Handle general errors
                setRealtimeError(data.data.error || 'Unknown error occurred');
                setRealtimeStatus('error');
                if (statusChangeRef.current && task) {
                  statusChangeRef.current(task.id, 'error');
                }
                break;
            }
          },
          onError: (error) => {
            console.error('Run subscription error:', error);
            setRealtimeError('Subscription error: ' + (error?.message || error));
            setRealtimeStatus('error');
          },
        }
      );
      unsub = () => subscription.unsubscribe();
    } catch (err) {
      console.error('Failed to subscribe to run output:', err);
      setRealtimeError('Failed to subscribe to run output');
      setRealtimeStatus('error');
    }
    return () => {
      if (unsub) unsub();
    };
  }, [runId, task, onRunIdClear]);

  // Auto-scroll to bottom when output updates
  useEffect(() => {
    if (outputRef.current && realtimeOutput.length > 0) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [realtimeOutput]);

  const output = runId ? realtimeOutput : historicalOutput
  console.log("Output info:", { runId, realtimeOutputLength: realtimeOutput.length, historicalOutputLength: historicalOutput.length, taskStatus: task?.status })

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
    <div className="h-full flex" data-testid="script-content">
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
          {loadingHistoricalOutput ? (
            <div className="flex items-center justify-center h-full bg-gray-900">
              <div className="text-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-400 mx-auto mb-4"></div>
                <h3 className="text-lg font-medium text-gray-400 mb-2">Loading output...</h3>
                <p className="text-gray-500">
                  Fetching execution history for this task
                </p>
              </div>
            </div>
          ) : (output.length > 0 || realtimeError || realtimeStatus === 'executing') ? (
            <div 
              ref={outputRef}
              className="h-full overflow-auto bg-gray-900 text-green-400 font-mono text-sm p-4"
              style={{ 
                fontFamily: 'Menlo, Monaco, "Courier New", monospace',
                backgroundColor: '#1a1a1a',
                color: '#00ff00'
              }}
            >
              {output.length > 0 && (
                <div className="space-y-1">
                  <div className="text-cyan-400 font-bold">
                    $ Executing Task: {task?.name || 'Unknown Task'}
                  </div>
                  <div className="text-gray-400">
                    =====================================
                  </div>
                  {output.map((line, index) => (
                    <div key={index}>
                      {formatOutput(line)}
                    </div>
                  ))}
                </div>
              )}
              
              {realtimeStatus === 'executing' && output.length === 0 && (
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
              
              {realtimeStatus === 'completed' && output.length > 0 && (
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
