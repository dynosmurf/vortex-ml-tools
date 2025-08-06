import React, { useEffect, useRef, useState } from 'react';
import { Visualization } from '../types';
import { PythonEditor } from '../../common/code-editor/PythonEditor';
import { Panel } from '../../common/layout/Panel';
import { PanelHeader } from '../../common/layout/PanelHeader'
import { PanelContent } from '../../common/layout/PanelContent'
import { trpc } from '../../../api';

interface VisualizationScriptFormProps {
  script: string;
  visualization: Visualization | null;
  canEdit: boolean;
  onChange: (script: string) => void;
  onVisualizationRefresh?: () => Promise<void>;
}

export const VisualizationScriptForm: React.FC<VisualizationScriptFormProps> = ({
  script,
  visualization,
  canEdit,
  onChange,
  onVisualizationRefresh,
}) => {
  const outputRef = useRef<HTMLDivElement>(null);
  const [realtimeOutput, setRealtimeOutput] = useState<string[]>([]);
  const [realtimeStatus, setRealtimeStatus] = useState<'executing' | 'completed' | 'error' | null>(null);
  const [realtimeError, setRealtimeError] = useState<string | null>(null);
  const [currentExecutionId, setCurrentExecutionId] = useState<string | null>(null);

  // Clear output when visualization changes or when execution starts
  useEffect(() => {
    if (!visualization?.id) {
      setRealtimeOutput([]);
      setRealtimeStatus(null);
      setRealtimeError(null);
      setCurrentExecutionId(null);
      return;
    }

    // Also clear when status is draft (no execution)
    if (visualization.status === 'draft') {
      setRealtimeOutput([]);
      setRealtimeStatus(null);
      setRealtimeError(null);
      setCurrentExecutionId(null);
    }
  }, [visualization?.id, visualization?.status]);

  // Subscribe to real-time execution updates
  useEffect(() => {
    if (!visualization?.id) {
      return;
    }

    console.log('🔔 Starting subscription for visualization:', visualization.id, 'status:', visualization?.status);

    // Try to subscribe with error handling
    let subscription: { unsubscribe: () => void } | null = null;
    
    try {
      subscription = trpc.vizService.onExecutionUpdate.subscribe(
        { vizId: visualization.id },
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
                break;
                
              case 'completed':
                console.log('✅ Completion update');
                setRealtimeStatus('completed');
                setRealtimeOutput(prev => [...prev, '✅ Visualization completed successfully']);
                
                // Refresh visualization data to get updated renderedHtml
                if (onVisualizationRefresh) {
                  console.log('🔄 Triggering visualization refresh after completion');
                  onVisualizationRefresh().catch((error) => {
                    console.error('❌ Failed to refresh visualization after completion:', error);
                  });
                }
                break;
            }
          },
          onError: (error) => {
            console.error('❌ Subscription error:', error);
            setRealtimeError('Connection error occurred during execution');
          },
          onStarted: () => {
            console.log('🟢 Subscription started for visualization:', visualization.id);
          },
          onStopped: () => {
            console.log('🔴 Subscription stopped for visualization:', visualization.id);
          },
        }
      );
    } catch (error) {
      console.error('❌ Failed to create subscription:', error);
      // Continue without real-time updates
      setRealtimeError('Real-time updates unavailable');
    }

    return () => {
      console.log('🔕 Unsubscribing from visualization updates');
      if (subscription && typeof subscription.unsubscribe === 'function') {
        try {
          subscription.unsubscribe();
        } catch (error) {
          console.error('Error unsubscribing:', error);
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visualization?.id]); // We only want to restart subscription when visualization ID changes

  // Load persisted execution output on mount or visualization change
  useEffect(() => {
    if (!visualization?.id) {
      return;
    }

    console.log('📦 Loading persisted execution output for visualization:', visualization.id);
    
    // TODO: Update to use run service for execution output
    // trpc.vizService.getExecutionOutput.query({ id: visualization.id })
    //   .then((result: any) => {
    //     console.log('📥 Loaded execution output:', result);
    //     
    //     // Set persisted output if available
    //     if (result.output && result.output.length > 0) {
    //       setRealtimeOutput(result.output);
    //     } else {
    //       setRealtimeOutput([]);
    //     }
    //     
    //     // Set status and error from database
    //     setRealtimeStatus(result.status === 'draft' ? null : result.status);
    //     setRealtimeError(result.errorMessage);
    //     
    //     // If execution is in progress, set the execution ID to the start time
    //     if (result.status === 'executing' && result.lastExecutionStartedAt) {
    //       setCurrentExecutionId(result.lastExecutionStartedAt.toISOString());
    //     }
    //   })
    //   .catch((error: any) => {
    //     console.error('❌ Failed to load execution output:', error);
    //   });
  }, [visualization?.id]);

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

  const formatOutput = (output: string[]) => {
    return output.map((line, index) => {
      let className = 'text-gray-300';
      let prefix = '';
      
      if (line.includes('VORTEX_STATUS:')) {
        className = 'text-cyan-400 font-medium';
        prefix = '🔄 ';
      } else if (line.includes('ERROR:') || line.includes('Error:')) {
        className = 'text-red-400';
        prefix = '❌ ';
      } else if (line.includes('✅')) {
        className = 'text-green-400 font-medium';
        prefix = '';
      } else if (line.trim().length > 0) {
        className = 'text-green-400';
        prefix = '   ';
      }
      
      return (
        <div key={index} className={className}>
          {prefix}{line.replace(/VORTEX_STATUS:\s*/, '')}
        </div>
      );
    });
  };

  // Determine what to show in the console
  const hasRealtimeOutput = realtimeOutput.length > 0;
  const showExecuting = visualization?.status === 'executing';
  const showError = realtimeError || visualization?.errorMessage;

  return (
    <div className="h-full flex">
      {/* Script Editor - Left Panel */}
      <Panel size="lg">
        <PanelHeader>
          <div>
            <h3 className="text-lg font-medium text-gray-900">Python Script</h3>
            <p className="text-sm text-gray-600 mt-1">
              Write your visualization script using the Visualization API
            </p>
          </div>
        </PanelHeader>
        <PanelContent padding="none" scrollable={false}>
          <PythonEditor
            value={script}
            onChange={onChange}
            disabled={!canEdit}
            placeholder={`# Example script using the Visualization API:
import pandas as pd

# Access input datasets
for input_dataset in visualization.inputs:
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
visualization.output(result)
print("Visualization completed successfully!")`}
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
            {visualization && (
              <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(visualization.status)}`}>
                {visualization.status === 'executing' && (
                  <svg className="animate-spin -ml-1 mr-2 h-3 w-3 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                )}
                {visualization.status.charAt(0).toUpperCase() + visualization.status.slice(1)}
              </span>
            )}
          </div>
        </PanelHeader>
        <PanelContent padding="none">
          {hasRealtimeOutput || showExecuting ? (
            <div 
              ref={outputRef}
              className="h-full overflow-auto bg-gray-900 text-green-400 font-mono text-sm p-4"
              style={{ 
                fontFamily: 'Menlo, Monaco, "Courier New", monospace',
                backgroundColor: '#1a1a1a',
                color: '#00ff00'
              }}
            >
              {/* Header */}
              <div className="space-y-1 mb-4">
                <div className="text-cyan-400 font-bold">
                  $ Executing Visualization: {visualization?.name}
                </div>
                <div className="text-gray-400">
                  =====================================
                </div>
              </div>

              {/* Real-time output */}
              {hasRealtimeOutput && (
                <div className="space-y-1">
                  {formatOutput(realtimeOutput)}
                </div>
              )}

              {/* Initial executing state */}
              {showExecuting && !hasRealtimeOutput && (
                <div className="text-cyan-400">
                  🔄 Starting execution...
                </div>
              )}
              
              {/* Error display */}
              {showError && (
                <div className="mt-4 border-t border-red-600 pt-4">
                  <div className="text-red-400 font-bold mb-2">
                    ❌ Execution Error:
                  </div>
                  <div className="text-red-300 whitespace-pre-wrap">
                    {realtimeError || visualization?.errorMessage}
                  </div>
                </div>
              )}
              
              {/* Executing indicator */}
              {showExecuting && (
                <div className="mt-2 text-cyan-400 flex items-center">
                  <div className="animate-pulse">⚡ Executing...</div>
                  <div className="ml-2 animate-bounce">|</div>
                </div>
              )}
              
              {/* Completion indicator */}
              {realtimeStatus === 'completed' && (
                <div className="mt-4 text-green-400 font-bold">
                  ✅ Visualization completed successfully
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-center h-full bg-gray-900">
              <div className="text-center">
                <div className="text-gray-500 text-4xl mb-4">🖥️</div>
                <h3 className="text-lg font-medium text-gray-400 mb-2">No output yet</h3>
                <p className="text-gray-500">
                  {visualization?.status === 'draft' 
                    ? 'Click "Execute" to run this script and see real-time output here'
                    : 'No execution output available'
                  }
                </p>
              </div>
            </div>
          )}
        </PanelContent>
        
      
      </Panel>

      {/* TODO: Link to preview */}
  
    </div>
  );
};
