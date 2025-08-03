import React from 'react';
import { TaskDetailsForm } from '../common';
import { SelectedFeature } from './FinalizeTaskList';

interface Dataset {
  id: number;
  name: string;
  description: string;
  sourceType: 'generation' | 'feature' | 'finalize';
  schema?: Record<string, string> | null;
  version: number;
}

interface FinalizeFormData {
  name: string;
  description: string;
  tags: string[];
  baseDatasetId: number;
  selectedFeatures: SelectedFeature[];
  rerunAutomatically: boolean;
}

interface FinalizeTaskDetailsFormProps {
  formData: FinalizeFormData;
  onFormDataChange: (data: Partial<FinalizeFormData>) => void;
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
  availableDatasets: Dataset[];
}

export const FinalizeTaskDetailsForm: React.FC<FinalizeTaskDetailsFormProps> = ({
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
      onSave={onSave}
      onCancel={onCancel}
      isCreatingNewTask={isCreatingNewTask}
      isFormValid={isFormValid}
      isLoading={isLoading}
      nameLabel="Finalize Task Name"
      descriptionLabel="Description"
      descriptionPlaceholder="Describe what this data finalization task does"
    >
      {/* Base Dataset Selection */}
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Base Dataset
          </label>
          <select
            value={formData.baseDatasetId || ''}
            onChange={(e) => onFormDataChange({ baseDatasetId: parseInt(e.target.value) })}
            disabled={!canEdit}
            className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-50 disabled:text-gray-500"
          >
            <option value="">Select a base dataset</option>
            {availableDatasets.map((dataset) => (
              <option key={dataset.id} value={dataset.id}>
                {dataset.name} (v{dataset.version}) - {dataset.description}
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
            Re-run automatically when datasets change
          </label>
        </div>
      </div>
    </TaskDetailsForm>
  );
};
