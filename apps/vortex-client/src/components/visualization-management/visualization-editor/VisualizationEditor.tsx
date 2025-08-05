import React, { useState, useEffect, useRef, useCallback } from 'react';
import { trpc } from '../../../api';
import { DetailsForm } from '../../shared/DetailsForm';
import { InputsForm } from '../../shared/InputsForm'
import { VisualizationScriptForm } from './VisualizationScriptForm';
import { VisualizationView } from './VisualizationView';
import { VisualizationEditorActions } from './VisualizationEditorActions'
import { VisualizationEditorTabs } from './VisualizationEditorTabs'
import { Visualization, InputDatasetDependency } from '../types';


export type VisualizationTabType = 'details' | 'inputs' | 'script' | 'view';

type SaveFn<T> = (id: number, data: T) => Promise<void>;

export class AutosaveManager<T extends object> {
  private id: number;
  private lastSaved: T;
  private pending: T | null = null;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly debounceDelay: number;
  private readonly saveFn: SaveFn<T>;

  constructor(id: number, initial: T, saveFn: SaveFn<T>, debounceDelay = 1000) {
    console.log('AutosaveManager initialized with id:', id, 'initial data:', initial);
    this.lastSaved = initial;
    this.saveFn = saveFn;
    this.debounceDelay = debounceDelay;
    this.id = id; // Assuming T has an 'id' field
  }

  update(id: number, data: T, onPending?: () => void) {
    console.log('AutosaveManager.update called with id:', id, 'data:', data);
    if (id !== this.id) return;
    if (JSON.stringify(data) === JSON.stringify(this.lastSaved)) return;

    if (onPending) {
      onPending();
    }

    console.log('AutosaveManager.update: setting pending data');
    this.pending = data;
    if (this.debounceTimer) clearTimeout(this.debounceTimer);

    this.debounceTimer = setTimeout(() => this.flush(), this.debounceDelay);
  }

  async flush() {
    if (!this.pending) return;

    const toSave = this.pending;
    this.pending = null;

    await this.saveFn(this.id, toSave);
    this.lastSaved = toSave;
  }

  forceSaveNow() {
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    return this.flush();
  }
}

interface VisualizationFormData {
  name: string;
  description: string;
  script: string;
  inputDatasets?: InputDatasetDependency[];
  tags?: string[];
}

interface VisualizationEditorProps {
  selectedVisualization: Visualization | null;
  showCreateForm: boolean;
  isPolling: boolean;
  initialTab?: VisualizationTabType;
  onVisualizationUpdate: (visualization: Visualization) => void;
  onVisualizationCreate: (visualization: Visualization) => void;
  onVisualizationDelete: (visualizationId: number) => void;
  onExecuteVisualization: (visualization: Visualization) => void;
  onTabChange?: (tab: VisualizationTabType) => void;
  onCancel: () => void;
}

const defaultScript = `# Use visualization.inputs to access input datasets 
print('visualization.inputs:', visualization.inputs);

# Create one or more RawDataset instances
dataset = RawDataset(pd.DataFrame())

# Pass the dataset/s to the visualization as its output
visualization.output(dataset)  # ← Set the output dataset for this visualization
`;

const initialFormData = {
  name: '',
  description: '',
  script: defaultScript,
  tags: [] as string[],
  inputDatasets: [] as InputDatasetDependency[],
};

const visualizationDataFromVisualization = (visualization: Visualization): VisualizationFormData => ({
  name: visualization.name,
  description: visualization.description,
  script: visualization.script,
  tags: visualization.tags || [],
  inputDatasets: visualization.inputDatasets || [],
});

export const VisualizationEditor: React.FC<VisualizationEditorProps> = ({
  selectedVisualization,
  showCreateForm,
  isPolling,
  initialTab,
  onVisualizationUpdate,
  onVisualizationCreate,
  onVisualizationDelete,
  onExecuteVisualization,
  onTabChange,
  onCancel,
}) => {
  const [activeTab, setActiveTab] = useState<VisualizationTabType>(initialTab || 'details');
  const [formData, setFormData] = useState<VisualizationFormData>(selectedVisualization ? visualizationDataFromVisualization(selectedVisualization) : initialFormData);

  const [saveStatus, setSaveStatus] = useState<'idle' | 'pending' | 'saving' | 'saved' | 'error'>('idle');
  const [tagInput, setTagInput] = useState('');

  // Update active tab when initialTab changes
  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Handle tab change with navigation
  const handleTabChange = (newTab: VisualizationTabType) => {
    setActiveTab(newTab);
    if (onTabChange) {
      onTabChange(newTab);
    }
  };

  // Auto-save state


  const handleSave = useCallback(async (id: number, dataToSave?: VisualizationFormData) => {
    console.log('Auto-saving visualization:', id, dataToSave);
    try {
      if (!dataToSave) {
        return;
      }

      setSaveStatus('saving');

      const result = await trpc.visualizationService.update.mutate({
        id,
        name: dataToSave.name,
        description: dataToSave.description,
        script: dataToSave.script,
        tags: dataToSave.tags,
        inputDatasets: dataToSave.inputDatasets,
      });

      setSaveStatus('saved');
      onVisualizationUpdate(result as Visualization);

        // Update existing visualization
    } catch (error) {
      setSaveStatus('error');
      console.error('Failed to auto-save visualization:', error);
    }
  }, [onVisualizationUpdate]);

  const managerRef = useRef<AutosaveManager<VisualizationFormData>>(null)

  useEffect(() => {
    if (!selectedVisualization) {
      return;
    }

    // Initialize a new autosave manager if selectedVisualization changes
    managerRef.current = new AutosaveManager(selectedVisualization.id, visualizationDataFromVisualization(selectedVisualization), handleSave)

  }, [selectedVisualization, handleSave]);

  const id = selectedVisualization?.id;
  useEffect(() => {
    if (managerRef.current && id) {
      // Update the autosave manager with the current form data
      managerRef.current.update(id, formData, () => { setSaveStatus('pending');});
    }
  }, [formData, id])
        
  const handleCreate = useCallback(async (dataToSave?: VisualizationFormData) => {    
    try {
      if (!dataToSave) {
        return;
      }

      setSaveStatus('saving');
      // Create new visualization
      const newVisualization = await trpc.visualizationService.create.mutate({
        name: dataToSave.name,
        description: dataToSave.description,
        script: dataToSave.script,
        inputDatasets: dataToSave.inputDatasets,
        tags: dataToSave.tags || [],
      });
      // Refetch to get complete visualization data
      const fullVisualization = await trpc.visualizationService.getById.query({
        id: newVisualization.id,
      });
      
      if (fullVisualization) {
        setSaveStatus('saved');
        onVisualizationCreate(fullVisualization);
      }
      
      // Reset form
      setFormData({
        name: '',
        description: '',
        script: defaultScript,
        tags: [],
        inputDatasets: [],
      });
    } catch (error) {
      console.error('Failed to create visualization:', error);
      setSaveStatus('error');
    }
  }, [onVisualizationCreate]);

  // Form change handlers
  const handleNameChange = (value: string) => {
    setFormData(prev => ({ ...prev, name: value }));
  };

  const handleDescriptionChange = (value: string) => {
    setFormData(prev => ({ ...prev, description: value }));
  };

  const handleScriptChange = (value: string) => {
    setFormData(prev => ({ ...prev, script: value }));
  };

  const handleInputDatasetsChange = (value: VisualizationFormData['inputDatasets']) => {
    setFormData(prev => ({ ...prev, inputDatasets: value }));
  };

  const addTag = () => {
    if (tagInput.trim() && !(formData.tags || []).includes(tagInput.trim())) {
      const newTags = [...(formData.tags || []), tagInput.trim()];
      setFormData(prev => ({ ...prev, tags: newTags }));
      setTagInput('');
    }
  };

  const removeTag = (tagToRemove: string) => {
    const newTags = (formData.tags || []).filter(tag => tag !== tagToRemove);
    setFormData(prev => ({ ...prev, tags: newTags }));
  };

  const handleDelete = async (visualization: Visualization) => {
    if (window.confirm('Are you sure you want to delete this visualization?')) {
      try {
        await trpc.visualizationService.delete.mutate({ id: visualization.id });
        onVisualizationDelete(visualization.id);
      } catch (error) {
        console.error('Failed to delete visualization:', error);
      }
    }
  };

  const handleCancel = () => {
    onCancel();
  };

  const handleExecute = useCallback(async (selectedVisualization: Visualization) => {
    if (!selectedVisualization) return;

    managerRef.current?.forceSaveNow();
    onExecuteVisualization(selectedVisualization);
  }, [onExecuteVisualization]);

  // Function to refresh visualization data (e.g., to get updated renderedHtml after execution)
  const handleRefreshVisualization = useCallback(async () => {
    if (!selectedVisualization?.id) return;

    try {
      console.log('🔄 Refreshing visualization data for ID:', selectedVisualization.id);
      const refreshedVisualization = await trpc.visualizationService.getById.query({
        id: selectedVisualization.id,
      });
      
      if (refreshedVisualization) {
        console.log('✅ Visualization data refreshed:', refreshedVisualization);
        onVisualizationUpdate(refreshedVisualization);
      }
    } catch (error) {
      console.error('❌ Failed to refresh visualization data:', error);
    }
  }, [selectedVisualization?.id, onVisualizationUpdate]);

  // Save status indicator component
  const SaveStatusIndicator = () => {
    if (!selectedVisualization) return null;

    const getStatusText = () => {
      switch (saveStatus) {
        case 'pending':
          return 'Pending changes...';
        case 'saving':
          return 'Saving...';
        case 'saved':
          return 'Saved';
        case 'error':
          return 'Save failed';
        default:
          return '';
      }
    };

    const getStatusIcon = () => {
      switch (saveStatus) {
        case 'pending':
          return '○';
        case 'saving':
          return '⟳';
        case 'saved':
          return '✓';
        case 'error':
          return '✗';
        default:
          return '';
      }
    };

    const getStatusColor = () => {
      switch (saveStatus) {
        case 'pending':
          return 'text-yellow-600';
        case 'saving':
          return 'text-blue-600';
        case 'saved':
          return 'text-green-600';
        case 'error':
          return 'text-red-600';
        default:
          return 'text-gray-500';
      }
    };

    return (
      <div className={`flex items-center gap-1 text-sm ${getStatusColor()}`}>
        <span className={saveStatus === 'saving' ? 'animate-spin' : ''}>{getStatusIcon()}</span>
        <span>{getStatusText()}</span>
      </div>
    );
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'details':
        return (
          <DetailsForm
            name={formData.name}
            description={formData.description}
            tags={formData.tags || []}
            tagInput={tagInput}
            canEdit={selectedVisualization?.status !== 'executing'}
            onNameChange={handleNameChange}
            onDescriptionChange={handleDescriptionChange}
            onTagInputChange={setTagInput}
            onAddTag={addTag}
            onRemoveTag={removeTag}
            context="visualization"
          />
        );
      case 'inputs':
        return (
          <InputsForm
            inputDatasets={formData.inputDatasets || []}
            canEdit={selectedVisualization?.status !== 'executing'}
            onInputDatasetsChange={handleInputDatasetsChange}
          />
        );
      case 'script':
        return (
          <VisualizationScriptForm
            script={formData.script}
            visualization={selectedVisualization}
            canEdit={selectedVisualization?.status !== 'executing'}
            onChange={handleScriptChange}
            onVisualizationRefresh={handleRefreshVisualization}
          />
        );
      case 'view':
        return (
          <VisualizationView
            visualization={selectedVisualization}
          />
        );
      default:
        return <div>Unknown tab</div>;
    }
  };

  if (!selectedVisualization && !showCreateForm) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <div className="text-gray-500 text-lg mb-4">
            Select a visualization or create a new one to get started
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Visualization Header with Actions */}
      <div className="px-6 py-4 border-gray-200">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">
              {showCreateForm ? 'Create New Visualization' : selectedVisualization?.name}
            </h1>
            {selectedVisualization && (
              <div className="flex items-center space-x-3 mt-1">
                <span
                  className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                    selectedVisualization.status === 'completed'
                      ? 'bg-green-100 text-green-800'
                      : selectedVisualization.status === 'executing'
                        ? 'bg-yellow-100 text-yellow-800'
                        : selectedVisualization.status === 'error'
                          ? 'bg-red-100 text-red-800'
                            : 'bg-gray-100 text-gray-800'
                  }`}
                >
                  {selectedVisualization.status}
                </span>
                <span className="text-sm text-gray-500">
                  v{selectedVisualization.version}
                </span>
                <SaveStatusIndicator />
                {isPolling && (
                  <div className="flex items-center space-x-1 text-xs text-blue-600">
                    <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                    <span>Live updates</span>
                  </div>
                )}
              </div>
            )}
          </div>
          <VisualizationEditorActions
            visualization={selectedVisualization}
            showCreateForm={showCreateForm}
            canEdit={selectedVisualization?.status !== 'executing'}
            onCreate={() => handleCreate(formData)}
            onCancel={showCreateForm ? handleCancel : undefined}
            onExecute={() => selectedVisualization && handleExecute(selectedVisualization)}
            onDelete={() => selectedVisualization && handleDelete(selectedVisualization)}
          />
        </div>
      </div>

      <VisualizationEditorTabs 
        activeTab={activeTab} 
        onTabChange={handleTabChange}
        visualization={selectedVisualization}
      />

      <div className="flex-1 overflow-hidden">{renderTabContent()}</div>
    </div>
  );
};