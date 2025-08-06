import React, { useEffect, useState } from 'react';
import { Visualization } from '../types';

interface VisualizationViewProps {
  visualization?: Visualization | null;
}

export const VisualizationView: React.FC<VisualizationViewProps> = ({ visualization }) => {
  const [htmlContent, setHtmlContent] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Fetch HTML content when visualization changes
  useEffect(() => {
    if (visualization?.id && visualization.status === 'completed') {
      setIsLoading(true);
      // TODO: Update to use new API for getting visualization HTML
      // trpc.vizService.getVisualizationHtml.query({ id: visualization.id })
      //   .then((result: any) => {
      //     setHtmlContent(result.html);
      //   })
      //   .catch((error: any) => {
      //     console.error('Failed to fetch visualization HTML:', error);
      //     setHtmlContent(null);
      //   })
      //   .finally(() => {
      //     setIsLoading(false);
      //   });
      
      // For now, show a placeholder
      setHtmlContent('<p>Visualization HTML content will be available when the API is updated.</p>');
      setIsLoading(false);
    } else {
      setHtmlContent(null);
    }
  }, [visualization?.id, visualization?.status]);

  // If no visualization or not completed, show empty state
  if (!visualization || visualization.status !== 'completed') {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-96 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
        <div className="text-center max-w-sm">
          <svg
            className="mx-auto h-12 w-12 text-gray-400 mb-4"
            stroke="currentColor"
            fill="none"
            viewBox="0 0 48 48"
          >
            <path
              d="M34 40h10v-4a6 6 0 00-10.712-3.714M34 40H14m20 0v-4a9.971 9.971 0 00-.712-3.714M14 40H4v-4a6 6 0 0110.713-3.714M14 40v-4c0-1.313.253-2.566.713-3.714m0 0A9.971 9.971 0 0118 28a9.971 9.971 0 014 .714"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            No Visualization Available
          </h3>
          <p className="text-gray-500">
            {visualization?.status === 'draft' && 'Execute the Python script to generate a visualization.'}
            {visualization?.status === 'executing' && 'Visualization is currently being generated...'}
            {visualization?.status === 'error' && 'An error occurred during visualization generation.'}
            {!visualization && 'Select a visualization to view its output.'}
          </p>
          {visualization?.errorMessage && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded text-sm text-red-600">
              <strong>Error:</strong> {visualization.errorMessage}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Show loading state while fetching HTML
  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-96 bg-gray-50 rounded-lg">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-500">Loading visualization...</p>
        </div>
      </div>
    );
  }

  // Show error state if HTML couldn't be loaded
  if (!htmlContent) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-96 bg-gray-50 rounded-lg border-2 border-dashed border-gray-300">
        <div className="text-center max-w-sm">
          <div className="mx-auto h-12 w-12 text-red-400 mb-4">⚠️</div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            Failed to Load Visualization
          </h3>
          <p className="text-gray-500">
            The visualization file could not be loaded. It may have been deleted or moved.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex-1 bg-white overflow-hidden">
        <iframe
          srcDoc={htmlContent}
          className="w-full h-full border-none"
          sandbox="allow-scripts allow-same-origin"
          title={`Visualization: ${visualization.name}`}
        />
      </div>
    </div>
  );
};
