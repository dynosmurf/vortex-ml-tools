import React from 'react';

interface ScriptEditorProps {
  script: string;
  onChange: (script: string) => void;
  canEdit: boolean;
  isEditing?: boolean;
  selectedTaskId?: number | null;
  setIsEditing?: (editing: boolean) => void;
  title?: string;
  description?: string;
  placeholder?: string;
  height?: string;
}

export const ScriptEditor: React.FC<ScriptEditorProps> = ({
  script,
  onChange,
  canEdit,
  isEditing = false,
  selectedTaskId = null,
  setIsEditing,
  title = 'Python Script',
  description = 'Write your Python script here.',
  placeholder = '# Write your Python script here...',
  height = 'h-96',
}) => {
  const handleScriptChange = (value: string) => {
    onChange(value);
    if (selectedTaskId && !isEditing && setIsEditing) {
      setIsEditing(true);
    }
  };

  return (
    <div className="flex-1 overflow-hidden">
      <div className="h-full flex flex-col">
        <div className="p-4 border-b border-gray-200">
          <h3 className="text-lg font-medium text-gray-900 mb-1">{title}</h3>
          {description && (
            <p className="text-sm text-gray-600">{description}</p>
          )}
        </div>
        
        <div className="flex-1 p-4">
          <textarea
            value={script}
            onChange={(e) => handleScriptChange(e.target.value)}
            disabled={!canEdit}
            className={`w-full ${height} px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-50 disabled:text-gray-500 font-mono text-sm resize-none`}
            placeholder={placeholder}
            spellCheck={false}
          />
        </div>
      </div>
    </div>
  );
};
