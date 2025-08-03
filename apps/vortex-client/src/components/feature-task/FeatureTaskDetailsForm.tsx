import React from 'react';
import { TaskDetailsForm } from '../common';
import { InputColumnSpec } from '../FeatureTaskManager';

interface FeatureFormData {
  name: string;
  description: string;
  script: string;
  tags: string[];
  inputDatasetId: number;
  expectedColumns: InputColumnSpec[];
  rerunAutomatically: boolean;
}

interface FeatureTaskDetailsFormProps {
  formData: FeatureFormData;
  onFormDataChange: (data: Partial<FeatureFormData>) => void;
  canEdit: boolean;
  tagInput: string;
  onTagInputChange: (value: string) => void;
  onAddTag: () => void;
  onRemoveTag: (tag: string) => void;
  availableDatasets: Array<{ id: number; name: string; description: string }>;
}

export const FeatureTaskDetailsForm: React.FC<FeatureTaskDetailsFormProps> = ({
  formData,
  onFormDataChange,
  canEdit,
  tagInput,
  onTagInputChange,
  onAddTag,
  onRemoveTag,
  availableDatasets,
}) => {
  return (
    <TaskDetailsForm
      formData={formData}
      onFormDataChange={onFormDataChange}
      canEdit={canEdit}
      tagInput={tagInput}
      onTagInputChange={onTagInputChange}
      onAddTag={onAddTag}
      onRemoveTag={onRemoveTag}
      nameLabel="Feature Task Name"
      descriptionLabel="Description"
      descriptionPlaceholder="Describe what this feature engineering task does"
    >
      {/* Input Dataset Selection */}
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Input Dataset
          </label>
          <select
            value={formData.inputDatasetId || ''}
            onChange={(e) => onFormDataChange({ inputDatasetId: parseInt(e.target.value) })}
            disabled={!canEdit}
            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-50 disabled:text-gray-500"
          >
            <option value="">Select an input dataset</option>
            {availableDatasets.map((dataset) => (
              <option key={dataset.id} value={dataset.id}>
                {dataset.name} - {dataset.description}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center">
          <input
            type="checkbox"
            id="rerun-automatically"
            checked={formData.rerunAutomatically}
            onChange={(e) => onFormDataChange({ rerunAutomatically: e.target.checked })}
            disabled={!canEdit}
            className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded disabled:opacity-50"
          />
          <label htmlFor="rerun-automatically" className="ml-2 block text-sm text-gray-700">
            Re-run automatically when input dataset changes
          </label>
        </div>
      </div>
    </TaskDetailsForm>
  );
};
