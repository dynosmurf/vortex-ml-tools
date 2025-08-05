import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { trpc } from '../../api';
import { LeftSidebar } from '../common/layout/LeftSidebar';
import { LeftSidebarHeader } from '../common/layout/LeftSidebarHeader';
import { LeftSidebarContent } from '../common/layout/LeftSidebarContent';
import { MainContainer } from '../common/layout/MainContainer';
import { MainContent } from '../common/layout/MainContent';
import { VisualizationList } from './VisualizationList';
import { VisualizationEditor } from './visualization-editor/VisualizationEditor';
import { Visualization, VisualizationEditorTabType } from './types';

// Main Component
export const VisualizationPage: React.FC = () => {
  const { visualizationId, tab } = useParams<{ visualizationId: string; tab: VisualizationEditorTabType }>();
  const navigate = useNavigate();
  
  const [visualizations, setVisualizations] = useState<Visualization[]>([]);
  const [selectedVisualization, setSelectedVisualization] = useState<Visualization | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [fullScreenViz, setFullScreenViz] = useState<Visualization | null>(null);
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // Form state for create/edit
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    script: '',
    inputDatasetIds: [] as number[],
    tags: [] as string[],
  });

  // Load visualizations and datasets
  useEffect(() => {
    loadData();
  }, []);

  // Load visualization from URL parameters
  useEffect(() => {
    if (visualizationId && visualizations.length > 0) {
      const visualization = visualizations.find(v => v.id === parseInt(visualizationId, 10));
      if (visualization) {
        setSelectedVisualization(visualization);
        setShowCreateForm(false);
      }
    }
  }, [visualizationId, visualizations]);

  // Handle tab change navigation
  const handleTabChange = (newTab: VisualizationEditorTabType) => {
    if (selectedVisualization) {
      navigate(`/visualizations/${selectedVisualization.id}/${newTab}`);
    }
  };

  // Auto-refresh when there are executing visualizations
  const isPolling = visualizations.some(viz => viz.status === 'executing');
  useEffect(() => {
    if (isPolling) {
      if (!pollingIntervalRef.current) {
        pollingIntervalRef.current = setInterval(() => {
          loadData();
        }, 2000);
      }
    } else {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
    }

    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
    };
  }, [isPolling]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      const vizResult = await trpc.visualizationService.list.query();
      setVisualizations(vizResult || []);
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleVisualizationSelect = (visualization: Visualization) => {
    // Navigate to the visualization with the current or default tab
    const currentTab = tab && ['details', 'inputs', 'script', 'view'].includes(tab) ? tab : 'details';
    navigate(`/visualizations/${visualization.id}/${currentTab}`);
  };

  const handleCreateNew = () => {
    navigate('/visualizations');
    setShowCreateForm(true);
    setSelectedVisualization(null);
  };

  const handleExecute = async (visualization: Visualization) => {
    try {
      await trpc.visualizationService.execute.mutate({ id: visualization.id });
      loadData(); // Refresh to show executing status
    } catch (error) {
      console.error('Failed to execute visualization:', error);
    }
  };

  const handleEdit = (visualization: Visualization) => {
    setFormData({
      name: visualization.name,
      description: visualization.description,
      script: visualization.script,
      inputDatasetIds: visualization.inputDatasets.map(d => d.id),
      tags: visualization.tags || [],
    });
    setShowCreateForm(true);
  };

  const handleVisualizationUpdate = (updatedVisualization: Visualization) => {
    setVisualizations(prev => 
      prev.map(viz => viz.id === updatedVisualization.id ? updatedVisualization : viz)
    );
    setSelectedVisualization(updatedVisualization);
  };

  const handleVisualizationCreate = (newVisualization: Visualization) => {
    setVisualizations(prev => [newVisualization, ...prev]);
    setSelectedVisualization(newVisualization);
    setShowCreateForm(false);
  };

  const handleVisualizationDelete = (visualizationId: number) => {
    setVisualizations(prev => prev.filter(viz => viz.id !== visualizationId));
    setSelectedVisualization(null);
  };

  const handleCancel = () => {
    navigate('/visualizations');
    setShowCreateForm(false);
    setSelectedVisualization(null);
  };

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      script: '',
      inputDatasetIds: [],
      tags: [],
    });
  };

  return (
    <MainContainer>
      <LeftSidebar width="lg">
        <LeftSidebarHeader>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">
              Visualizations
            </h2>
            <button
              onClick={handleCreateNew}
              className="inline-flex items-center px-3 py-1.5 border border-transparent text-xs font-medium rounded text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              New Visualization
            </button>
          </div>
        </LeftSidebarHeader>

        <LeftSidebarContent>
          <VisualizationList
            visualizations={visualizations || []}
            selectedVisualization={selectedVisualization}
            onVisualizationSelect={handleVisualizationSelect}
            isLoading={isLoading}
            onCreateNew={handleCreateNew}
          />
        </LeftSidebarContent>
      </LeftSidebar>

      <MainContent>
        <VisualizationEditor
          key={selectedVisualization?.id || 'new-Visualization-editor'}
          selectedVisualization={selectedVisualization}
          showCreateForm={showCreateForm}
          isPolling={isPolling}
          initialTab={tab}
          onVisualizationUpdate={handleVisualizationUpdate}
          onVisualizationCreate={handleVisualizationCreate}
          onVisualizationDelete={handleVisualizationDelete}
          onExecuteVisualization={handleExecute}
          onTabChange={handleTabChange}
          onCancel={handleCancel}
        />
      </MainContent>
    </MainContainer>
  );
};
