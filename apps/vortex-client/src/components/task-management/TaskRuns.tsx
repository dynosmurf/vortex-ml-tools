import React, { useEffect, useRef, useState } from 'react';
import { Task, Run } from '../../types/shared';
import { trpc } from '../../api';

interface TaskRunsProps {
  task: Task | null;
}

export const TaskRuns: React.FC<TaskRunsProps> = ({ task }) => {
  const outputRef = useRef<HTMLDivElement>(null);
  const [runs, setRuns] = useState<Run[]>([]);
  const [selectedRun, setSelectedRun] = useState<Run | null>(null);
  const [runOutput, setRunOutput] = useState<string[]>([]);
  const [loadingRuns, setLoadingRuns] = useState(false);
  const [loadingOutput, setLoadingOutput] = useState(false);
  const [previewDataset, setPreviewDataset] = useState<{ id: number; name: string } | null>(null);
  const [previewData, setPreviewData] = useState<{
    data?: Array<Record<string, unknown>>;
    summary?: {
      total_rows?: number;
      columns?: number;
    };
  } | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  // Load runs when task changes
  useEffect(() => {
    if (task?.name) {
      setLoadingRuns(true);
      // Use the new endpoint to get runs for all versions of the task
      trpc.runService.getRunsForTaskName.query({
        taskName: task.name,
      })
        .then((fetchedRuns) => {
          setRuns(fetchedRuns);
          // Auto-select the latest run if available
          if (fetchedRuns.length > 0) {
            setSelectedRun(fetchedRuns[0]);
          } else {
            setSelectedRun(null);
            setRunOutput([]);
          }
        })
        .catch((error) => {
          console.error('Failed to load runs:', error);
          setRuns([]);
          setSelectedRun(null);
          setRunOutput([]);
        })
        .finally(() => {
          setLoadingRuns(false);
        });
    } else {
      setRuns([]);
      setSelectedRun(null);
      setRunOutput([]);
    }
  }, [task?.name]);

  // Load output when selected run changes
  useEffect(() => {
    if (selectedRun?.id) {
      setLoadingOutput(true);
      trpc.runService.getRunOutput.query({
        runId: selectedRun.id,
      })
        .then((output) => {
          setRunOutput(output.combined || []);
        })
        .catch((error) => {
          console.error('Failed to load run output:', error);
          setRunOutput(['Failed to load output: ' + error.message]);
        })
        .finally(() => {
          setLoadingOutput(false);
        });
    } else {
      setRunOutput([]);
    }
  }, [selectedRun?.id]);

  const openDatasetPreview = async (dataset: { id: number; name: string }) => {
    setPreviewDataset(dataset);
    setIsLoadingPreview(true);
    setPreviewError(null);
    setPreviewData(null);

    try {
      const data = await trpc.datasetService.getPreview.query({
        id: dataset.id,
        lines: 20
      });
      setPreviewData(data);
    } catch (error) {
      console.error('Failed to load dataset preview:', error);
      setPreviewError(error instanceof Error ? error.message : 'Failed to load preview');
    } finally {
      setIsLoadingPreview(false);
    }
  };

  const closePreview = () => {
    setPreviewDataset(null);
    setPreviewData(null);
    setPreviewError(null);
  };

  // Auto-scroll to bottom when output updates
  useEffect(() => {
    if (outputRef.current && runOutput.length > 0) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [runOutput]);

  if (!task) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="text-gray-500">
            Select a task to view its execution history
          </div>
        </div>
      </div>
    );
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'running': return 'bg-blue-100 text-blue-800';
      case 'completed': return 'bg-green-100 text-green-800';
      case 'error': return 'bg-red-100 text-red-800';
      case 'cancelled': return 'bg-gray-100 text-gray-800';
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

  const formatDuration = (startTime: Date, endTime: Date | null): string => {
    if (!endTime) return 'Running...';
    const duration = new Date(endTime).getTime() - new Date(startTime).getTime();
    const seconds = Math.floor(duration / 1000);
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes}m ${remainingSeconds}s`;
  };

  return (
    <div className="flex-1 overflow-hidden" data-testid="runs-content">
      <div className="h-full flex">
        {/* Runs History - Left Panel */}
        <div className="w-1/3 border-r border-gray-200 flex flex-col">
          {/* Header */}
          <div className="p-4 border-b border-gray-200 bg-gray-50">
            <h3 className="text-lg font-medium text-gray-900">Execution History</h3>
            <p className="text-sm text-gray-600 mt-1">
              {task.name} - All Versions
            </p>
          </div>

          {/* Runs List */}
          <div className="flex-1 overflow-auto" data-testid="run-results">
            {loadingRuns ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                <span className="ml-2 text-gray-600">Loading runs...</span>
              </div>
            ) : runs.length > 0 ? (
              <div className="space-y-1 p-2">
                {runs.map((run) => (
                  <div
                    key={run.id}
                    onClick={() => setSelectedRun(run)}
                    className={`p-3 rounded-lg cursor-pointer transition-colors ${
                      selectedRun?.id === run.id
                        ? 'bg-blue-50 border border-blue-200'
                        : 'bg-white border border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center space-x-2">
                        <span className="text-sm font-medium text-gray-900">
                          Run #{run.id}
                        </span>
                        {run.taskVersion && (
                          <span className="inline-flex px-2 py-1 text-xs font-medium rounded bg-gray-100 text-gray-600">
                            v{run.taskVersion}
                          </span>
                        )}
                      </div>
                      <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(run.status)}`}>
                        {run.status === 'running' && (
                          <svg className="animate-spin -ml-1 mr-1 h-3 w-3 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                        )}
                        {run.status.charAt(0).toUpperCase() + run.status.slice(1)}
                      </span>
                    </div>
                    <div className="text-xs text-gray-500 space-y-1">
                      <div>Started: {new Date(run.startTime).toLocaleString()}</div>
                      <div>Duration: {formatDuration(run.startTime, run.endTime)}</div>
                      {run.exitCode !== null && (
                        <div>Exit Code: {run.exitCode}</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center justify-center py-8">
                <div className="text-center">
                  <div className="text-gray-500 text-2xl mb-2">📋</div>
                  <p className="text-gray-500 text-sm">
                    No execution history yet
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Output Display - Right Panel */}
        <div className="flex-1 flex flex-col">
          {/* Header */}
          <div className="p-4 border-b border-gray-200 bg-gray-50">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-medium text-gray-900">
                {selectedRun ? (
                  <span>
                    Run #{selectedRun.id} Output
                    {selectedRun.taskVersion && (
                      <span className="ml-2 text-sm font-normal text-gray-600">
                        (v{selectedRun.taskVersion})
                      </span>
                    )}
                  </span>
                ) : (
                  'Select a Run'
                )}
              </h3>
              {selectedRun && (
                <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(selectedRun.status)}`}>
                  {selectedRun.status.charAt(0).toUpperCase() + selectedRun.status.slice(1)}
                </span>
              )}
            </div>
            {selectedRun && (
              <div className="mt-2 text-sm text-gray-600">
                Started: {new Date(selectedRun.startTime).toLocaleString()} • 
                Duration: {formatDuration(selectedRun.startTime, selectedRun.endTime)}
              </div>
            )}
          </div>

          {/* Output Content */}
          <div className="flex-1 overflow-hidden">
            {!selectedRun ? (
              <div className="flex items-center justify-center h-full bg-gray-900">
                <div className="text-center">
                  <div className="text-gray-500 text-4xl mb-4">🖥️</div>
                  <h3 className="text-lg font-medium text-gray-400 mb-2">Select a run</h3>
                  <p className="text-gray-500">
                    Choose a run from the history to view its output
                  </p>
                </div>
              </div>
            ) : loadingOutput ? (
              <div className="flex items-center justify-center h-full bg-gray-900">
                <div className="text-center">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-400 mx-auto mb-4"></div>
                  <h3 className="text-lg font-medium text-gray-400 mb-2">Loading output...</h3>
                  <p className="text-gray-500">
                    Fetching execution logs for Run #{selectedRun.id}
                  </p>
                </div>
              </div>
            ) : runOutput.length > 0 ? (
              <div 
                ref={outputRef}
                data-testid="run-output"
                className="h-full overflow-auto bg-gray-900 text-green-400 font-mono text-sm p-4"
                style={{ 
                  fontFamily: 'Menlo, Monaco, "Courier New", monospace',
                  backgroundColor: '#1a1a1a',
                  color: '#00ff00'
                }}
              >
                <div className="space-y-1">
                  <div className="text-cyan-400 font-bold">
                    $ Run #{selectedRun.id} - {task.name}
                  </div>
                  <div className="text-gray-400">
                    =====================================
                  </div>
                  {runOutput.map((line, index) => (
                    <div key={index}>
                      {formatOutput(line)}
                    </div>
                  ))}
                </div>
                
                {selectedRun.status === 'running' && (
                  <div className="mt-2 text-cyan-400 flex items-center">
                    <div className="animate-pulse">⚡ Executing...</div>
                    <div className="ml-2 animate-bounce">|</div>
                  </div>
                )}
                
                {selectedRun.status === 'completed' && (
                  <div className="mt-4 text-green-400 font-bold">
                    ✅ Run completed successfully
                  </div>
                )}
                
                {selectedRun.status === 'error' && selectedRun.errorMessage && (
                  <div className="mt-4 border-t border-red-600 pt-4" data-testid="run-error">
                    <div className="text-red-400 font-bold mb-2">
                      ❌ Execution Error:
                    </div>
                    <div className="text-red-300 whitespace-pre-wrap">
                      {selectedRun.errorMessage}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-center h-full bg-gray-900">
                <div className="text-center">
                  <div className="text-gray-500 text-4xl mb-4">📝</div>
                  <h3 className="text-lg font-medium text-gray-400 mb-2">No output available</h3>
                  <p className="text-gray-500">
                    This run did not produce any output
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Generated Datasets */}
          {task.generatedDatasets && task.generatedDatasets.length > 0 && (
            <div className="border-t border-gray-200 bg-green-50 p-4">
              <h4 className="text-sm font-medium text-green-800 mb-2">
                📊 Generated Datasets ({task.generatedDatasets.length})
              </h4>
              <div className="space-y-2">
                {task.generatedDatasets.map((dataset) => (
                  <div key={dataset.id} className="flex items-center justify-between bg-white rounded px-3 py-2 border border-green-200">
                    <div className="flex items-center space-x-2">
                      <span className="text-sm font-medium text-gray-900">{dataset.name}</span>
                      <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                        dataset.status === 'completed' 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {dataset.status}
                      </span>
                    </div>
                    <div className="flex items-center space-x-3">
                      {dataset.status === 'completed' && (
                        <button
                          onClick={() => openDatasetPreview(dataset)}
                          className="text-xs text-blue-600 hover:text-blue-800 font-medium"
                        >
                          Preview
                        </button>
                      )}
                      <div className="text-xs text-gray-500">
                        {new Date(dataset.createdAt).toLocaleString()}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Dataset Preview Modal */}
      {previewDataset && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[80vh] overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <h3 className="text-lg font-medium text-gray-900">
                Dataset Preview: {previewDataset.name}
              </h3>
              <button
                onClick={closePreview}
                className="text-gray-400 hover:text-gray-600"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-4 overflow-auto max-h-[calc(80vh-120px)]">
              {isLoadingPreview && (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                  <span className="ml-2 text-gray-600">Loading preview...</span>
                </div>
              )}

              {previewError && (
                <div className="bg-red-50 border border-red-200 rounded-md p-4">
                  <div className="flex">
                    <div className="flex-shrink-0">
                      <svg className="h-5 w-5 text-red-400" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div className="ml-3">
                      <h3 className="text-sm font-medium text-red-800">Error loading preview</h3>
                      <p className="text-sm text-red-700 mt-1">{previewError}</p>
                    </div>
                  </div>
                </div>
              )}

              {previewData && !isLoadingPreview && !previewError && (
                <div className="space-y-4">
                  {/* Data Summary */}
                  {previewData.summary && (
                    <div className="bg-gray-50 rounded-lg p-3">
                      <h4 className="text-sm font-medium text-gray-700 mb-2">Dataset Summary</h4>
                      <div className="text-xs text-gray-600 space-y-1">
                        {previewData.summary.total_rows && (
                          <div>Total rows: {previewData.summary.total_rows.toLocaleString()}</div>
                        )}
                        {previewData.summary.columns && (
                          <div>Columns: {previewData.summary.columns}</div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Preview Data */}
                  {previewData.data && Array.isArray(previewData.data) && previewData.data.length > 0 && (
                    <div>
                      <h4 className="text-sm font-medium text-gray-700 mb-2">Data Preview (first 20 rows)</h4>
                      <div className="overflow-x-auto border border-gray-200 rounded-lg">
                        <table className="min-w-full divide-y divide-gray-200">
                          <thead className="bg-gray-50">
                            <tr>
                              {Object.keys(previewData.data[0]).map((column) => (
                                <th
                                  key={column}
                                  className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                                >
                                  {column}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="bg-white divide-y divide-gray-200">
                            {previewData.data.map((row: Record<string, unknown>, index: number) => (
                              <tr key={index} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                                {Object.values(row).map((value, cellIndex) => (
                                  <td key={cellIndex} className="px-3 py-2 text-xs text-gray-900 max-w-xs truncate">
                                    {value !== null && value !== undefined ? String(value) : ''}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* Raw Data Fallback */}
                  {previewData && !previewData.data && (
                    <div>
                      <h4 className="text-sm font-medium text-gray-700 mb-2">Raw Preview Data</h4>
                      <pre className="bg-gray-100 p-3 rounded text-xs overflow-auto max-h-64">
                        {JSON.stringify(previewData, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex justify-end p-4 border-t border-gray-200">
              <button
                onClick={closePreview}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
