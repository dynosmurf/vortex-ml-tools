import React, { useEffect, useRef, useState } from 'react';
import { DatasetTask } from '../task-management/TaskEditor';
import { trpc } from '../../api';
import { PythonEditor } from '../code-editor/PythonEditor';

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

  const openDatasetPreview = async (dataset: { id: number; name: string }) => {
    setPreviewDataset(dataset);
    setIsLoadingPreview(true);
    setPreviewError(null);
    setPreviewData(null);

    try {
      const data = await trpc.rawDatasetService.getPreview.query({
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
    <div className="flex">
      {/* Script Editor - Left Side */}
      <div className="w-1/2 border-r border-gray-200 flex flex-col">
        <div className="p-4 border-b border-gray-200 bg-gray-50">
          <h3 className="text-lg font-medium text-gray-900">Python Script</h3>
          <p className="text-sm text-gray-600 mt-1">
            Write your task script using the Task API
          </p>
        </div>
        <div className="flex-1 p-4">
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
                  <div className="flex items-center space-x-2">
                    {dataset.status === 'completed' && (
                      <button
                        onClick={() => openDatasetPreview(dataset)}
                        className="text-xs text-blue-600 hover:text-blue-800 font-medium"
                      >
                        Preview
                      </button>
                    )}
                    <div className="text-gray-500">
                      {new Date(dataset.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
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
