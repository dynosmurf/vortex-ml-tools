import React from 'react';

interface ScriptEditorProps {
  script: string;
  canEdit: boolean;
  isEditing: boolean;
  selectedTaskId: number | null;
  onScriptChange: (script: string) => void;
  setIsEditing: (editing: boolean) => void;
}

export const ScriptEditor: React.FC<ScriptEditorProps> = ({
  script,
  canEdit,
  isEditing,
  selectedTaskId,
  onScriptChange,
  setIsEditing,
}) => {
  const handleScriptChange = (value: string) => {
    onScriptChange(value);
    if (selectedTaskId && !isEditing) setIsEditing(true);
  };

  return (
    <div className="w-1/2 p-4 h-full">
      <h3 className="text-sm font-medium text-gray-700 mb-2">
        Dataset Generation Script
      </h3>
      <div className="text-xs text-gray-500 mb-2">
        Your script must return a RawDataset instance. Import it from
        vortex_dataset.
      </div>
      <textarea
        value={script}
        onChange={e => handleScriptChange(e.target.value)}
        disabled={!canEdit}
        className="w-full h-full font-mono text-sm p-4 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
        placeholder="# Your dataset generation script..."
        style={{ height: 'calc(100% - 60px)' }}
      />
    </div>
  );
};
