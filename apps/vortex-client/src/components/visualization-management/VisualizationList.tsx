import React from 'react';
import VisualizationCard from './VisualizationCard';
import { Visualization } from '../../types/shared';

export interface VisualizationListProps {
  visualizations: Visualization[];
  selectedVisualization: Visualization | null;
  onVisualizationSelect: (visualization: Visualization) => void;
  isLoading: boolean;
  onCreateNew: () => void;
}

export const VisualizationList: React.FC<VisualizationListProps> = ({
  visualizations,
  selectedVisualization,
  onVisualizationSelect,
}) => {
  return (

        <div className="space-y-3">
          {visualizations.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <div className="text-4xl mb-4">📊</div>
              <p className="mb-2">No visualizations found</p>
              <p className="text-sm">Create your first visualization to get started</p>
            </div>
          ) : (
            visualizations.map((visualization) => (
              <VisualizationCard
                key={visualization.id}
                visualization={visualization}
                isSelected={selectedVisualization?.id === visualization.id}
                onClick={() => onVisualizationSelect(visualization)}
              />
            ))
          )}
        </div>
  );
};