import React from 'react';

interface TaskDetailsHeaderProps {
  name: string;
  description: string;
  tags: string[];
  tagInput: string;
  canEdit: boolean;
  isEditing: boolean;
  selectedTaskId: number | null;
  onNameChange: (name: string) => void;
  onDescriptionChange: (description: string) => void;
  onTagInputChange: (tagInput: string) => void;
  onAddTag: () => void;
  onRemoveTag: (tag: string) => void;
  setIsEditing: (editing: boolean) => void;
}

export const TaskDetailsHeader: React.FC<TaskDetailsHeaderProps> = ({
  name,
  description,
  tags,
  tagInput,
  canEdit,
  isEditing,
  selectedTaskId,
  onNameChange,
  onDescriptionChange,
  onTagInputChange,
  onAddTag,
  onRemoveTag,
  setIsEditing,
}) => {
  const handleNameChange = (value: string) => {
    onNameChange(value);
    if (selectedTaskId && !isEditing) setIsEditing(true);
  };

  const handleDescriptionChange = (value: string) => {
    onDescriptionChange(value);
    if (selectedTaskId && !isEditing) setIsEditing(true);
  };

  return (
    <div className="bg-white border-b border-gray-200 p-4">
      <div className="space-y-4">
        {/* Name and Description */}
        <div className="flex space-x-4">
          <input
            type="text"
            placeholder="Task name"
            value={name}
            onChange={e => handleNameChange(e.target.value)}
            disabled={!canEdit}
            className="px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
          />
          <input
            type="text"
            placeholder="Description"
            value={description}
            onChange={e => handleDescriptionChange(e.target.value)}
            disabled={!canEdit}
            className="flex-1 px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
          />
        </div>

        {/* Tags */}
        <div>
          <div className="flex space-x-2 mb-2">
            <input
              type="text"
              placeholder="Add tag..."
              value={tagInput}
              onChange={e => onTagInputChange(e.target.value)}
              onKeyPress={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onAddTag();
                }
              }}
              disabled={!canEdit}
              className="px-3 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
            />
            <button
              onClick={onAddTag}
              disabled={!canEdit}
              className="px-3 py-1 text-sm bg-gray-500 text-white rounded hover:bg-gray-600 disabled:bg-gray-300"
            >
              Add Tag
            </button>
          </div>

          {tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {tags.map(tag => (
                <span
                  key={tag}
                  className="inline-flex items-center px-2 py-1 text-sm bg-blue-100 text-blue-800 rounded"
                >
                  {tag}
                  {canEdit && (
                    <button
                      onClick={() => onRemoveTag(tag)}
                      className="ml-1 text-blue-600 hover:text-blue-800"
                    >
                      ×
                    </button>
                  )}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
