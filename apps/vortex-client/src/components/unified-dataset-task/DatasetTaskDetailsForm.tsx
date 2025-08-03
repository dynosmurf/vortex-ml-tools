import React from 'react';
import { DatasetTask, InputDatasetDependency } from '../UnifiedDatasetTaskManager';

interface TaskFormData {
  name: string;
  description: string;
  script: string;
  tags: string[];
  inputDatasets: InputDatasetDependency[];
  rerunAutomatically: boolean;
}

interface DatasetTaskDetailsFormProps {
  formData: TaskFormData;
  onFormDataChange: (data: Partial<TaskFormData>) => void;
  canEdit: boolean;
  tagInput: string;
  onTagInputChange: (value: string) => void;
  onAddTag: () => void;
  onRemoveTag: (tag: string) => void;
  selectedTask: DatasetTask | null;
  onSave: () => void;
  onCancel: () => void;
}

export const DatasetTaskDetailsForm: React.FC<DatasetTaskDetailsFormProps> = ({
  formData,
  onFormDataChange,
  canEdit,
  tagInput,
  onTagInputChange,
  onAddTag,
  onRemoveTag,
  selectedTask,
  onSave,
  onCancel,
}) => {
  return (
    <div className="space-y-6">
      {/* Basic Information */}
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Basic Information</h3>
        <div className="space-y-4">
          <div>
            <label htmlFor="task-name" className="block text-sm font-medium text-gray-700 mb-1">
              Task Name
            </label>
            <input
              id="task-name"
              type="text"
              value={formData.name}
              onChange={(e) => onFormDataChange({ name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              placeholder="Enter task name"
              disabled={!canEdit}
            />
          </div>

          <div>
            <label htmlFor="task-description" className="block text-sm font-medium text-gray-700 mb-1">
              Description
            </label>
            <textarea
              id="task-description"
              value={formData.description}
              onChange={(e) => onFormDataChange({ description: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              placeholder="Describe what this task does"
              disabled={!canEdit}
            />
          </div>
        </div>
      </div>

      {/* Input Datasets Configuration */}
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Input Datasets</h3>
        <p className="text-gray-500 mb-4">
          Input dataset configuration will be implemented here.
        </p>
        {/* TODO: Implement input datasets management with the new inputDatasets structure */}
      </div>

      {/* Automation Options */}
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Automation</h3>
        <label className="flex items-center text-sm">
          <input
            type="checkbox"
            checked={formData.rerunAutomatically}
            onChange={(e) => onFormDataChange({ rerunAutomatically: e.target.checked })}
            className="mr-2"
            disabled={!canEdit}
          />
          Automatically rerun when input datasets are updated
        </label>
      </div>

      {/* Tags */}
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Tags</h3>
        <div className="space-y-3">
          {formData.tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {formData.tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800"
                >
                  {tag}
                  {canEdit && (
                    <button
                      onClick={() => onRemoveTag(tag)}
                      className="ml-1.5 inline-flex items-center justify-center w-4 h-4 rounded-full text-blue-400 hover:bg-blue-200 hover:text-blue-600 focus:outline-none"
                    >
                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                        <path
                          fillRule="evenodd"
                          d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </button>
                  )}
                </span>
              ))}
            </div>
          )}

          {canEdit && (
            <div className="flex space-x-2">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => onTagInputChange(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && onAddTag()}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                placeholder="Add a tag"
              />
              <button
                onClick={onAddTag}
                disabled={!tagInput.trim() || formData.tags.includes(tagInput.trim())}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                Add
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Actions</h3>
        <div className="flex space-x-3">
          <button
            onClick={onSave}
            disabled={!formData.name.trim() || !formData.script.trim() || !canEdit}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-gray-300 disabled:cursor-not-allowed"
          >
            {selectedTask ? 'Update' : 'Create'} Task
          </button>
          <button
            onClick={onCancel}
            className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
