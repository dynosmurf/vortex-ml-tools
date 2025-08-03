import React from 'react';
import { InputColumnSpec } from '../FeatureTaskManager';

interface FormData {
  name: string;
  description: string;
  script: string;
  tags: string[];
  inputDatasetId: number;
  expectedColumns: InputColumnSpec[];
  rerunAutomatically: boolean;
}

interface TaskDetailsFormProps {
  formData: FormData;
  onFormDataChange: (data: Partial<FormData>) => void;
  canEdit: boolean;
  tagInput: string;
  onTagInputChange: (value: string) => void;
  onAddTag: () => void;
  onRemoveTag: (tag: string) => void;
}

export const TaskDetailsForm: React.FC<TaskDetailsFormProps> = ({
  formData,
  onFormDataChange,
  canEdit,
  tagInput,
  onTagInputChange,
  onAddTag,
  onRemoveTag,
}) => {
  return (
    <div className="space-y-6">
      {/* Basic Info */}
      <div className="grid grid-cols-1 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Task Name
          </label>
          <input
            type="text"
            value={formData.name}
            onChange={e => onFormDataChange({ name: e.target.value })}
            disabled={!canEdit}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
            placeholder="Enter task name"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Description
          </label>
          <textarea
            value={formData.description}
            onChange={e => onFormDataChange({ description: e.target.value })}
            disabled={!canEdit}
            rows={2}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100"
            placeholder="Describe what this feature engineering task does"
          />
        </div>
      </div>

      {/* Tags */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Tags
        </label>
        {canEdit && (
          <div className="flex mb-2">
            <input
              type="text"
              value={tagInput}
              onChange={e => onTagInputChange(e.target.value)}
              onKeyPress={e => e.key === 'Enter' && onAddTag()}
              className="flex-1 px-3 py-2 border border-gray-300 rounded-l-md focus:outline-none focus:ring-blue-500 focus:border-blue-500"
              placeholder="Add a tag"
            />
            <button
              onClick={onAddTag}
              className="px-4 py-2 bg-blue-500 text-white rounded-r-md hover:bg-blue-600"
            >
              Add
            </button>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {formData.tags.map((tag, index) => (
            <span
              key={index}
              className="px-2 py-1 bg-blue-100 text-blue-800 rounded-full text-sm flex items-center"
            >
              {tag}
              {canEdit && (
                <button
                  onClick={() => onRemoveTag(tag)}
                  className="ml-2 text-blue-600 hover:text-blue-800"
                >
                  ×
                </button>
              )}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
