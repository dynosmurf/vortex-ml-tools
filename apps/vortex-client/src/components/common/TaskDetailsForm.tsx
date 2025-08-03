import React from 'react';

interface BaseFormData {
  name: string;
  description: string;
  tags: string[];
}

interface TaskDetailsFormProps<T extends BaseFormData = BaseFormData> {
  formData: T;
  onFormDataChange: (data: Partial<T>) => void;
  canEdit: boolean;
  tagInput: string;
  onTagInputChange: (value: string) => void;
  onAddTag: () => void;
  onRemoveTag: (tag: string) => void;
  onSave?: () => void;
  onCancel?: () => void;
  isCreatingNewTask?: boolean;
  isFormValid?: boolean;
  isLoading?: boolean;
  children?: React.ReactNode; // For additional form fields
  nameLabel?: string;
  descriptionLabel?: string;
  descriptionPlaceholder?: string;
}

export const TaskDetailsForm = <T extends BaseFormData = BaseFormData>({
  formData,
  onFormDataChange,
  canEdit,
  tagInput,
  onTagInputChange,
  onAddTag,
  onRemoveTag,
  onSave,
  onCancel,
  isCreatingNewTask = false,
  isFormValid = true,
  isLoading = false,
  children,
  nameLabel = 'Task Name',
  descriptionLabel = 'Description',
  descriptionPlaceholder = 'Enter task description',
}: TaskDetailsFormProps<T>) => {
  return (
    <div className="space-y-6">
      {/* Basic Information */}
      <div>
        <h3 className="text-lg font-medium text-gray-900 mb-4">Basic Information</h3>
        <div className="space-y-4">
          <div>
            <label htmlFor="task-name" className="block text-sm font-medium text-gray-700 mb-1">
              {nameLabel}
            </label>
            <input
              id="task-name"
              type="text"
              value={formData.name}
              onChange={(e) => onFormDataChange({ name: e.target.value } as Partial<T>)}
              disabled={!canEdit}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-50 disabled:text-gray-500"
              placeholder="Enter task name"
            />
          </div>

          <div>
            <label htmlFor="task-description" className="block text-sm font-medium text-gray-700 mb-1">
              {descriptionLabel}
            </label>
            <textarea
              id="task-description"
              rows={3}
              value={formData.description}
              onChange={(e) => onFormDataChange({ description: e.target.value } as Partial<T>)}
              disabled={!canEdit}
              className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-50 disabled:text-gray-500"
              placeholder={descriptionPlaceholder}
            />
          </div>
        </div>
      </div>

      {/* Additional Fields */}
      {children && (
        <div>
          <h3 className="text-lg font-medium text-gray-900 mb-4">Configuration</h3>
          {children}
        </div>
      )}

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
                disabled={!tagInput.trim()}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                Add
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Action Buttons for Create Task */}
      {isCreatingNewTask && onSave && onCancel && (
        <div>
          <h3 className="text-lg font-medium text-gray-900 mb-4">Actions</h3>
          <div className="flex space-x-3">
            <button
              onClick={onSave}
              disabled={!isFormValid || isLoading}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:bg-gray-300 disabled:cursor-not-allowed"
            >
              {isLoading ? 'Creating...' : 'Create Task'}
            </button>
            <button
              onClick={onCancel}
              disabled={isLoading}
              className="px-4 py-2 bg-gray-500 text-white rounded-md hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
