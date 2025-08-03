import React, { useState, useEffect } from 'react';
import { trpc } from '../api';
import { MainContainer, MainContent } from './layout';
import {
  FinalizeTaskList,
  EmptyState,
  type FinalizeTask,
  type SelectedFeature,
} from './finalize-task';
import { 
  TaskTabs
} from './common';

interface Dataset {
  id: number;
  name: string;
  description: string;
  sourceType: 'generation' | 'feature' | 'finalize';
  schema?: Record<string, string> | null;
  version: number;
}

export const FinalizeTaskManager: React.FC = () => {
  const [tasks, setTasks] = useState<FinalizeTask[]>([]);
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [selectedTask, setSelectedTask] = useState<FinalizeTask | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [activeTab, setActiveTab] = useState<
    'details' | 'data-sources' | 'script' | 'output'
  >('details');
  const [availableDatasets, setAvailableDatasets] = useState<Dataset[]>([]);
  const [availableFeatureDatasets, setAvailableFeatureDatasets] = useState<
    Dataset[]
  >([]);
  

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    script: `# Available variables:
# - base_df: The base dataset as a pandas DataFrame
# - feature_datasets: List of selected feature DataFrames

# Combine your data here
# Example:
# combined_df = base_df.copy()
# for feature_df in feature_datasets:
#     combined_df = pd.concat([combined_df, feature_df], axis=1)

# Split into train/validation/test sets
# You must create at least train_df
# val_df and test_df are optional

from sklearn.model_selection import train_test_split

# Example split
train_df, temp_df = train_test_split(combined_df, test_size=0.3, random_state=42)
val_df, test_df = train_test_split(temp_df, test_size=0.5, random_state=42)

# Alternative: Only training set
# train_df = combined_df.copy()`,
    tags: [] as string[],
    baseDatasetId: 0,
    selectedFeatures: [] as SelectedFeature[],
    rerunAutomatically: false,
  });



  // Load tasks
  const loadTasks = async () => {
    try {
      const taskList = await trpc.finalizeTaskService.list.query();
      setTasks(taskList);
    } catch (error) {
      console.error('Failed to load finalize tasks:', error);
    }
  };

  // Load available datasets
  const loadAvailableDatasets = async () => {
    try {
      const [genDatasets, featureDatasets] = await Promise.all([
        trpc.rawDatasetService.listBySourceType.query({
          sourceType: 'generation',
        }),
        trpc.rawDatasetService.listBySourceType.query({
          sourceType: 'feature',
        }),
      ]);

      setAvailableDatasets(genDatasets);
      setAvailableFeatureDatasets(featureDatasets);
    } catch (error) {
      console.error('Failed to load available datasets:', error);
    }
  };

  // Load selected task
  const loadSelectedTask = async (id: number) => {
    try {
      const task = await trpc.finalizeTaskService.getById.query({ id });
      if (task) {
        setSelectedTask(task);
      }
    } catch (error) {
      console.error('Failed to load finalize task:', error);
    }
  };

  useEffect(() => {
    loadTasks();
    loadAvailableDatasets();
  }, []);

  useEffect(() => {
    if (selectedTaskId) {
      loadSelectedTask(selectedTaskId);
    }
  }, [selectedTaskId]);

  const handleExecute = async (id: number) => {
    try {
      await trpc.finalizeTaskService.execute.mutate({ id });
      await loadTasks();
      if (selectedTaskId === id) {
        await loadSelectedTask(id);
      }
    } catch (error) {
      console.error('Failed to execute finalize task:', error);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this finalize task?')) return;

    try {
      await trpc.finalizeTaskService.delete.mutate({ id });
      await loadTasks();
      if (selectedTaskId === id) {
        setSelectedTaskId(null);
        setSelectedTask(null);
      }
    } catch (error) {
      console.error('Failed to delete finalize task:', error);
    }
  };

  const addSelectedFeature = async (datasetId: number) => {
    const dataset = availableFeatureDatasets.find(d => d.id === datasetId);
    if (!dataset) return;

    const existingFeature = formData.selectedFeatures.find(
      f => f.datasetId === datasetId
    );
    if (existingFeature) return;

    // Get full dataset details including schema
    try {
      const fullDataset = await trpc.rawDatasetService.getById.query({
        id: datasetId,
      });
      console.log('Full dataset loaded:', fullDataset);
      console.log('Dataset schema:', fullDataset?.schema);

      let schema = fullDataset?.schema || {};
      let availableColumns = Object.keys(schema);

      // If schema is empty, try to get schema from dataset preview
      if (availableColumns.length === 0) {
        console.log('Schema is empty, trying to get preview...');
        try {
          const preview = await trpc.rawDatasetService.getPreview.query({
            id: datasetId,
            lines: 1,
          });
          console.log('Preview data:', preview);

          if (
            preview &&
            typeof preview === 'object' &&
            !Array.isArray(preview)
          ) {
            // If preview is an object, use its keys as column names
            availableColumns = Object.keys(preview);
          } else if (
            Array.isArray(preview) &&
            preview.length > 0 &&
            typeof preview[0] === 'object'
          ) {
            // If preview is an array of objects, use the first object's keys
            availableColumns = Object.keys(preview[0]);
          }

          // Create a basic schema mapping (all columns as string type)
          schema = {};
          availableColumns.forEach(col => {
            schema[col] = 'string';
          });

          console.log('Generated schema from preview:', schema);
          console.log('Available columns from preview:', availableColumns);
        } catch (previewError) {
          console.error('Failed to get preview:', previewError);
        }
      }

      console.log('Final available columns:', availableColumns);

      setFormData(prev => ({
        ...prev,
        selectedFeatures: [
          ...prev.selectedFeatures,
          {
            datasetId: dataset.id,
            datasetName: dataset.name,
            featureColumns: availableColumns, // Default to all columns
          },
        ],
      }));
    } catch (error) {
      console.error('Failed to load dataset schema:', error);
      // Fallback: add with empty columns
      setFormData(prev => ({
        ...prev,
        selectedFeatures: [
          ...prev.selectedFeatures,
          {
            datasetId: dataset.id,
            datasetName: dataset.name,
            featureColumns: [],
          },
        ],
      }));
    }
  };

  const removeSelectedFeature = (datasetId: number) => {
    setFormData(prev => ({
      ...prev,
      selectedFeatures: prev.selectedFeatures.filter(
        f => f.datasetId !== datasetId
      ),
    }));
  };



  const renderTabContent = () => {
    if (showCreateForm) {
      switch (activeTab) {
        case 'details':
          return (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-3">
                  Basic Information
                </h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Task Name
                    </label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={e =>
                        setFormData(prev => ({ ...prev, name: e.target.value }))
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                      placeholder="Enter task name"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Description
                    </label>
                    <textarea
                      value={formData.description}
                      onChange={e =>
                        setFormData(prev => ({
                          ...prev,
                          description: e.target.value,
                        }))
                      }
                      rows={3}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                      placeholder="Enter task description"
                    />
                  </div>
                  <div className="flex space-x-3">
                    <button
                      onClick={handleSubmit}
                      disabled={
                        !formData.name.trim() || !formData.baseDatasetId
                      }
                      className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed"
                    >
                      Create Task
                    </button>
                    <button
                      onClick={() => setShowCreateForm(false)}
                      className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );

        case 'data-sources':
          return (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-3">
                  Base Dataset
                </h3>
                <select
                  value={formData.baseDatasetId}
                  onChange={e =>
                    setFormData(prev => ({
                      ...prev,
                      baseDatasetId: parseInt(e.target.value),
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value={0}>Select base dataset</option>
                  {availableDatasets.map(dataset => (
                    <option key={dataset.id} value={dataset.id}>
                      {dataset.name} - {dataset.description}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-3">
                  Feature Datasets
                </h3>
                <div className="space-y-3">
                  {formData.selectedFeatures.map(feature => (
                    <div
                      key={feature.datasetId}
                      className="bg-purple-50 p-4 rounded-lg"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <h4 className="text-sm font-medium text-purple-900">
                          {feature.datasetName}
                        </h4>
                        <button
                          onClick={() =>
                            removeSelectedFeature(feature.datasetId)
                          }
                          className="text-red-500 hover:text-red-700"
                        >
                          Remove
                        </button>
                      </div>
                      <p className="text-sm text-purple-700">
                        {feature.featureColumns.join(', ')}
                      </p>
                    </div>
                  ))}

                  <select
                    onChange={e => {
                      const datasetId = parseInt(e.target.value);
                      if (datasetId) {
                        addSelectedFeature(datasetId);
                        e.target.value = '';
                      }
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="">Add feature dataset</option>
                    {availableFeatureDatasets
                      .filter(
                        dataset =>
                          !formData.selectedFeatures.find(
                            f => f.datasetId === dataset.id
                          )
                      )
                      .map(dataset => (
                        <option key={dataset.id} value={dataset.id}>
                          {dataset.name} - {dataset.description}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            </div>
          );

        case 'script':
          return (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-3">
                  Finalization Script
                </h3>
                <div className="bg-gray-50 border border-gray-200 rounded-lg">
                  <div className="px-4 py-2 bg-gray-100 border-b border-gray-200 rounded-t-lg">
                    <span className="text-sm font-medium text-gray-700">
                      Python Script
                    </span>
                  </div>
                  <textarea
                    value={formData.script}
                    onChange={e =>
                      setFormData(prev => ({ ...prev, script: e.target.value }))
                    }
                    rows={20}
                    className="w-full p-4 font-mono text-sm border-none resize-none focus:outline-none focus:ring-0"
                    placeholder="# Enter your Python script here..."
                  />
                </div>
              </div>
            </div>
          );

        default:
          return null;
      }
    } else if (selectedTask) {
      switch (activeTab) {
        case 'details':
          return (
            <div className="space-y-6">
              {/* Basic Information */}
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-3">
                  Basic Information
                </h3>
                <div className="bg-gray-50 p-4 rounded-lg">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <dt className="text-sm font-medium text-gray-600">
                        Name
                      </dt>
                      <dd className="text-sm text-gray-900 mt-1">
                        {selectedTask.name}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-sm font-medium text-gray-600">
                        Status
                      </dt>
                      <dd className="text-sm text-gray-900 mt-1">
                        <span
                          className={`px-2 py-1 text-xs font-medium rounded-full ${
                            selectedTask.status === 'draft'
                              ? 'bg-yellow-100 text-yellow-800'
                              : selectedTask.status === 'frozen'
                                ? 'bg-green-100 text-green-800'
                                : 'bg-gray-100 text-gray-800'
                          }`}
                        >
                          {selectedTask.status === 'draft' ? 'Draft' : 'Frozen'}
                        </span>
                      </dd>
                    </div>
                  </div>
                  {selectedTask.description && (
                    <div className="mt-4">
                      <dt className="text-sm font-medium text-gray-600">
                        Description
                      </dt>
                      <dd className="text-sm text-gray-900 mt-1">
                        {selectedTask.description}
                      </dd>
                    </div>
                  )}
                </div>
              </div>

              {/* Tags */}
              {selectedTask.tags && selectedTask.tags.length > 0 && (
                <div>
                  <h3 className="text-lg font-medium text-gray-900 mb-3">
                    Tags
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedTask.tags.map(tag => (
                      <span
                        key={tag}
                        className="px-3 py-1 text-sm bg-green-100 text-green-800 rounded-full"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );

        case 'data-sources':
          return (
            <div className="space-y-6">
              {/* Base Dataset */}
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-3">
                  Base Dataset
                </h3>
                <div className="bg-blue-50 p-4 rounded-lg">
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="text-sm font-medium text-blue-900">
                        {selectedTask.baseDataset.name}
                      </h4>
                      {selectedTask.baseDataset.description && (
                        <p className="text-sm text-blue-700 mt-1">
                          {selectedTask.baseDataset.description}
                        </p>
                      )}
                    </div>
                    <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded">
                      Base
                    </span>
                  </div>
                </div>
              </div>

              {/* Feature Datasets */}
              {selectedTask.selectedFeatures.length > 0 && (
                <div>
                  <h3 className="text-lg font-medium text-gray-900 mb-3">
                    Feature Datasets
                  </h3>
                  <div className="space-y-3">
                    {selectedTask.selectedFeatures.map(feature => (
                      <div
                        key={feature.datasetId}
                        className="bg-purple-50 p-4 rounded-lg"
                      >
                        <div className="flex items-start justify-between mb-2">
                          <h4 className="text-sm font-medium text-purple-900">
                            {feature.datasetName}
                          </h4>
                          <span className="px-2 py-1 text-xs font-medium bg-purple-100 text-purple-800 rounded">
                            Features
                          </span>
                        </div>
                        <div>
                          <p className="text-xs text-purple-600 mb-1">
                            Selected Features:
                          </p>
                          <p className="text-sm text-purple-700">
                            {feature.featureColumns.join(', ')}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedTask.selectedFeatures.length === 0 && (
                <div>
                  <h3 className="text-lg font-medium text-gray-900 mb-3">
                    Feature Datasets
                  </h3>
                  <div className="text-center py-8 text-gray-500">
                    <svg
                      className="mx-auto h-12 w-12 text-gray-400"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
                      />
                    </svg>
                    <p className="mt-2">No feature datasets selected</p>
                  </div>
                </div>
              )}
            </div>
          );

        case 'script':
          return (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-3">
                  Finalization Script
                </h3>
                <div className="bg-gray-50 border border-gray-200 rounded-lg">
                  <div className="px-4 py-2 bg-gray-100 border-b border-gray-200 rounded-t-lg">
                    <span className="text-sm font-medium text-gray-700">
                      Python Script
                    </span>
                  </div>
                  <pre className="p-4 text-sm font-mono whitespace-pre-wrap overflow-auto max-h-96">
                    {selectedTask.script}
                  </pre>
                </div>
              </div>
            </div>
          );

        case 'output':
          return (
            <div className="space-y-6">
              {/* Error Display */}
              {selectedTask.error && (
                <div>
                  <h3 className="text-lg font-medium text-red-700 mb-3">
                    Execution Error
                  </h3>
                  <div className="bg-red-50 border border-red-200 rounded-lg">
                    <div className="px-4 py-2 bg-red-100 border-b border-red-200 rounded-t-lg">
                      <span className="text-sm font-medium text-red-700">
                        Error Output
                      </span>
                    </div>
                    <pre className="p-4 text-sm font-mono whitespace-pre-wrap text-red-800 overflow-auto max-h-96">
                      {selectedTask.error}
                    </pre>
                  </div>
                </div>
              )}

              {/* Execution Output */}
              {selectedTask.executionOutput && (
                <div>
                  <h3 className="text-lg font-medium text-gray-900 mb-3">
                    Execution Output
                  </h3>
                  <div className="bg-gray-900 border border-gray-700 rounded-lg">
                    <div className="px-4 py-2 bg-gray-800 border-b border-gray-700 rounded-t-lg">
                      <span className="text-sm font-medium text-gray-300">
                        Console Output
                      </span>
                    </div>
                    <pre className="p-4 text-sm font-mono whitespace-pre-wrap text-green-400 overflow-auto max-h-96">
                      {selectedTask.executionOutput}
                    </pre>
                  </div>
                </div>
              )}

              {!selectedTask.error && !selectedTask.executionOutput && (
                <div className="text-center py-8 text-gray-500">
                  <svg
                    className="mx-auto h-12 w-12 text-gray-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                    />
                  </svg>
                  <p className="mt-2">No execution output available</p>
                  <p className="text-sm">Execute the task to see output here</p>
                </div>
              )}
            </div>
          );

        default:
          return null;
      }
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.baseDatasetId) return;

    try {
      await trpc.finalizeTaskService.create.mutate({
        name: formData.name,
        description: formData.description,
        script: formData.script,
        tags: formData.tags,
        baseDatasetId: formData.baseDatasetId,
        selectedFeatures: formData.selectedFeatures,
        rerunAutomatically: formData.rerunAutomatically,
      });

      // Reset form and reload tasks
      setFormData({
        name: '',
        description: '',
        script: `# Available variables:
# - base_df: The base dataset as a pandas DataFrame
# - feature_datasets: List of selected feature DataFrames

# Combine your data here
# Example:
# combined_df = base_df.copy()
# for feature_df in feature_datasets:
#     combined_df = pd.concat([combined_df, feature_df], axis=1)

# Split into train/validation/test sets
# You must create at least train_df
# val_df and test_df are optional

from sklearn.model_selection import train_test_split

# Example split
train_df, temp_df = train_test_split(combined_df, test_size=0.3, random_state=42)
val_df, test_df = train_test_split(temp_df, test_size=0.5, random_state=42)

# Alternative: Only training set
# train_df = combined_df.copy()`,
        tags: [],
        baseDatasetId: 0,
        selectedFeatures: [],
        rerunAutomatically: false,
      });
      setShowCreateForm(false);
      await loadTasks();
    } catch (error) {
      console.error('Failed to create finalize task:', error);
    }
  };

  return (
    <MainContainer>
      <div className="flex h-full">
        <FinalizeTaskList
          tasks={tasks}
          selectedTaskId={selectedTaskId}
          onTaskSelect={setSelectedTaskId}
          onCreateNew={() => setShowCreateForm(true)}
        />

        <MainContent>
          <div className="p-4 h-full">
            {showCreateForm || selectedTask ? (
              <div className="bg-white rounded-lg p-6 h-full flex flex-col">
                {/* Task Header */}
                <div className="mb-6 flex-shrink-0">
                  <div className="flex justify-between items-start">
                    <div>
                      <h1 className="text-2xl font-bold text-gray-900">
                        {showCreateForm
                          ? 'Create New Finalize Task'
                          : selectedTask!.name}
                      </h1>
                      {!showCreateForm && selectedTask!.description && (
                        <p className="text-gray-600 mt-1">
                          {selectedTask!.description}
                        </p>
                      )}
                    </div>
                    {!showCreateForm && (
                      <div className="flex space-x-2">
                        {selectedTask!.status === 'draft' && (
                          <button
                            onClick={() => handleExecute(selectedTask!.id)}
                            className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 flex items-center"
                          >
                            <svg
                              className="w-4 h-4 mr-2"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M14.828 14.828a4 4 0 01-5.656 0M9 10h1m4 0h1m-6 4h1m4 0h1m-6-8h1m4 0h1m-6 4h1m4 0h1M7 7h10a2 2 0 012 2v10a2 2 0 01-2 2H7a2 2 0 01-2-2V9a2 2 0 012-2z"
                              />
                            </svg>
                            Execute
                          </button>
                        )}
                        {selectedTask!.status === 'frozen' && (
                          <button
                            onClick={() => handleExecute(selectedTask!.id)}
                            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 flex items-center"
                          >
                            <svg
                              className="w-4 h-4 mr-2"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                              />
                            </svg>
                            Re-execute
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(selectedTask!.id)}
                          className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600 flex items-center"
                        >
                          <svg
                            className="w-4 h-4 mr-2"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                            />
                          </svg>
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Tabs */}
                <div className="flex-shrink-0">
                  <TaskTabs
                    activeTab={activeTab}
                    onTabChange={(tab) => setActiveTab(tab as 'details' | 'data-sources' | 'script' | 'output')}
                    availableTabs={
                      !showCreateForm &&
                      !!(selectedTask?.executionOutput || selectedTask?.error)
                        ? ['details', 'data-sources', 'script', 'output']
                        : ['details', 'data-sources', 'script']
                    }
                    isExecuting={selectedTask?.status === 'executing'}
                  />
                </div>

                {/* Tab Content */}
                <div className="flex-1 overflow-y-auto">
                  {renderTabContent()}
                </div>
              </div>
            ) : (
              <EmptyState />
            )}
          </div>
        </MainContent>
      </div>
    </MainContainer>
  );
};
