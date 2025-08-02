import React, { useState, useEffect } from 'react';
import { trpc } from '../api';

interface PythonCode {
  id: number;
  name: string;
  code: string;
  description?: string;
  status: 'running' | 'completed' | 'error' | 'stopped';
  output?: string;
  error?: string;
  executionTime?: number;
  createdAt: Date;
  updatedAt: Date;
}

export const PythonCodeEditor: React.FC = () => {
  const [codeList, setCodeList] = useState<PythonCode[]>([]);
  const [selectedCodeId, setSelectedCodeId] = useState<number | null>(null);
  const [selectedCode, setSelectedCode] = useState<PythonCode | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState(
    '# Write your Python code here\nprint("Hello, World!")'
  );
  const [description, setDescription] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  // Load code list
  const loadCodeList = async () => {
    try {
      const list = await trpc.pythonCodeService.list.query();
      setCodeList(list);
    } catch (error) {
      console.error('Failed to load code list:', error);
    }
  };

  // Load selected code
  const loadSelectedCode = async (id: number) => {
    try {
      const codeData = await trpc.pythonCodeService.getById.query({ id });
      setSelectedCode(codeData);
      if (!isEditing) {
        setName(codeData.name);
        setCode(codeData.code);
        setDescription(codeData.description || '');
      }
    } catch (error) {
      console.error('Failed to load code:', error);
    }
  };

  // Initial load
  useEffect(() => {
    loadCodeList();
  }, []);

  // Load selected code when ID changes
  useEffect(() => {
    if (selectedCodeId) {
      const loadSelected = async () => {
        try {
          const codeData = await trpc.pythonCodeService.getById.query({
            id: selectedCodeId,
          });
          setSelectedCode(codeData);
          if (!isEditing) {
            setName(codeData.name);
            setCode(codeData.code);
            setDescription(codeData.description || '');
          }
        } catch (error) {
          console.error('Failed to load code:', error);
        }
      };
      loadSelected();
    }
  }, [selectedCodeId, isEditing]);

  const resetForm = () => {
    setName('');
    setCode('# Write your Python code here\nprint("Hello, World!")');
    setDescription('');
    setSelectedCodeId(null);
    setSelectedCode(null);
    setIsEditing(false);
  };

  const handleSave = async () => {
    if (!name.trim() || !code.trim()) return;

    setIsLoading(true);
    try {
      if (selectedCodeId && isEditing) {
        await trpc.pythonCodeService.update.mutate({
          id: selectedCodeId,
          name,
          code,
          description,
        });
        await loadSelectedCode(selectedCodeId);
      } else {
        const newCode = await trpc.pythonCodeService.create.mutate({
          name,
          code,
          description,
        });
        setSelectedCodeId(newCode.id);
      }
      await loadCodeList();
      setIsEditing(false);
    } catch (error) {
      console.error('Failed to save code:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleExecute = async () => {
    if (!selectedCodeId) return;

    setIsLoading(true);
    try {
      await trpc.pythonCodeService.execute.mutate({ id: selectedCodeId });
      await loadSelectedCode(selectedCodeId);
      await loadCodeList();
    } catch (error) {
      console.error('Failed to execute code:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedCodeId) return;

    if (!confirm('Are you sure you want to delete this code?')) return;

    setIsLoading(true);
    try {
      await trpc.pythonCodeService.delete.mutate({ id: selectedCodeId });
      await loadCodeList();
      resetForm();
    } catch (error) {
      console.error('Failed to delete code:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const formatExecutionTime = (time?: number) => {
    if (!time) return '';
    return `${time.toFixed(2)}s`;
  };

  return (
    <div className="flex h-full bg-gray-100">
      {/* Sidebar - Code List */}
      <div className="w-1/4 bg-white border-r border-gray-200 p-4 overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold">Python Scripts</h2>
          <button
            onClick={resetForm}
            className="px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 text-sm"
          >
            New
          </button>
        </div>

        <div className="space-y-2">
          {codeList.map(item => (
            <div
              key={item.id}
              onClick={() => setSelectedCodeId(item.id)}
              className={`p-3 border rounded cursor-pointer ${
                selectedCodeId === item.id
                  ? 'border-blue-500 bg-blue-50'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="font-medium">{item.name}</div>
              <div className="text-sm text-gray-500">{item.description}</div>
              <div className="flex items-center justify-between mt-2">
                <span
                  className={`px-2 py-1 text-xs rounded ${
                    item.status === 'completed'
                      ? 'bg-green-100 text-green-800'
                      : item.status === 'error'
                        ? 'bg-red-100 text-red-800'
                        : item.status === 'running'
                          ? 'bg-yellow-100 text-yellow-800'
                          : 'bg-gray-100 text-gray-800'
                  }`}
                >
                  {item.status}
                </span>
                {item.executionTime && (
                  <span className="text-xs text-gray-500">
                    {formatExecutionTime(item.executionTime)}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 p-4">
          <div className="flex items-center space-x-4">
            <input
              type="text"
              placeholder="Script name"
              value={name}
              onChange={e => {
                setName(e.target.value);
                if (selectedCodeId && !isEditing) setIsEditing(true);
              }}
              className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
              type="text"
              placeholder="Description (optional)"
              value={description}
              onChange={e => {
                setDescription(e.target.value);
                if (selectedCodeId && !isEditing) setIsEditing(true);
              }}
              className="flex-1 px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              onClick={handleSave}
              disabled={!name.trim() || !code.trim() || isLoading}
              className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 disabled:bg-gray-300"
            >
              {isLoading
                ? 'Saving...'
                : selectedCodeId && isEditing
                  ? 'Update'
                  : 'Save'}
            </button>
            <button
              onClick={handleExecute}
              disabled={
                !selectedCodeId ||
                selectedCode?.status === 'running' ||
                isLoading
              }
              className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-gray-300"
            >
              {selectedCode?.status === 'running' ? 'Running...' : 'Execute'}
            </button>
            {selectedCodeId && (
              <button
                onClick={handleDelete}
                disabled={isLoading}
                className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600 disabled:bg-gray-300"
              >
                Delete
              </button>
            )}
          </div>
        </div>

        {/* Code Editor */}
        <div className="flex-1 flex">
          <div className="w-1/2 p-4">
            <h3 className="text-sm font-medium text-gray-700 mb-2">
              Python Code
            </h3>
            <textarea
              value={code}
              onChange={e => {
                setCode(e.target.value);
                if (selectedCodeId && !isEditing) setIsEditing(true);
              }}
              className="w-full h-full font-mono text-sm p-4 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="# Write your Python code here"
            />
          </div>

          {/* Results Panel */}
          <div className="w-1/2 p-4 bg-gray-50">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium text-gray-700">Results</h3>
              {selectedCode?.executionTime && (
                <span className="text-sm text-gray-500">
                  Executed in {formatExecutionTime(selectedCode.executionTime)}
                </span>
              )}
            </div>

            {selectedCode?.status === 'running' && (
              <div className="text-yellow-600 mb-4">🔄 Executing...</div>
            )}

            {selectedCode?.output && (
              <div className="mb-4">
                <h4 className="text-sm font-medium text-green-700 mb-1">
                  Output:
                </h4>
                <pre className="bg-white p-3 border rounded text-sm font-mono whitespace-pre-wrap">
                  {selectedCode.output}
                </pre>
              </div>
            )}

            {selectedCode?.error && (
              <div className="mb-4">
                <h4 className="text-sm font-medium text-red-700 mb-1">
                  Error:
                </h4>
                <pre className="bg-red-50 p-3 border border-red-200 rounded text-sm font-mono whitespace-pre-wrap text-red-800">
                  {selectedCode.error}
                </pre>
              </div>
            )}

            {!selectedCode && (
              <div className="text-gray-500 text-sm">
                Select a script from the sidebar or create a new one to see
                results here.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
