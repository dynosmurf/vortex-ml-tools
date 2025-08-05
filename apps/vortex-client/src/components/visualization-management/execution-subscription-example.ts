/**
 * Example of how to use the visualization execution subscription on the client side
 * 
 * This shows how the frontend can subscribe to real-time updates during visualization execution
 */

import { trpc } from '../api'; // Assuming this is your tRPC client setup

// Example: Subscribe to execution updates for a specific visualization
export const subscribeToVisualizationExecution = (visualizationId: number) => {
  // Start the subscription
  const subscription = trpc.visualizationService.onExecutionUpdate.subscribe(
    { visualizationId },
    {
      onData: (data) => {
        console.log('Received execution update:', data);
        
        switch (data.type) {
          case 'status':
            console.log('Status changed to:', data.data.status);
            // Update UI to show new status
            break;
            
          case 'output':
            console.log('Script output:', data.data.output);
            // Append output to a log viewer or console component
            break;
            
          case 'error':
            console.log('Script error:', data.data.error);
            // Show error in UI
            break;
            
          case 'completed':
            console.log('Execution completed:', data.data.html);
            // Show final visualization result
            // Update status to completed
            break;
        }
      },
      onError: (error) => {
        console.error('Subscription error:', error);
        // Handle subscription errors
      },
      onComplete: () => {
        console.log('Subscription completed');
        // Handle subscription completion
      },
    }
  );

  // Return unsubscribe function
  return () => {
    subscription.unsubscribe();
  };
};

// Example: Execute visualization and subscribe to updates
export const executeVisualizationWithUpdates = async (visualizationId: number) => {
  // Start subscription first
  const unsubscribe = subscribeToVisualizationExecution(visualizationId);
  
  try {
    // Execute the visualization
    const result = await trpc.visualizationService.execute.mutate({ id: visualizationId });
    console.log('Execution started:', result);
    
    // The subscription will now receive real-time updates
    // Don't unsubscribe immediately - let it run until completion
    
    return result;
  } catch (error) {
    console.error('Failed to start execution:', error);
    unsubscribe(); // Clean up subscription on error
    throw error;
  }
};

/**
 * React Hook example for using the subscription in a component
 */
import { useEffect, useState } from 'react';

export const useVisualizationExecution = (visualizationId: number | null) => {
  const [status, setStatus] = useState<'executing' | 'completed' | 'error' | null>(null);
  const [output, setOutput] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [html, setHtml] = useState<string | null>(null);

  useEffect(() => {
    if (!visualizationId) return;

    const unsubscribe = trpc.visualizationService.onExecutionUpdate.subscribe(
      { visualizationId },
      {
        onData: (data) => {
          switch (data.type) {
            case 'status':
              setStatus(data.data.status || null);
              break;
              
            case 'output':
              if (data.data.output) {
                setOutput(prev => [...prev, data.data.output!]);
              }
              break;
              
            case 'error':
              setError(data.data.error || null);
              setStatus('error');
              break;
              
            case 'completed':
              setStatus('completed');
              setHtml(data.data.html || null);
              break;
          }
        },
        onError: (error) => {
          console.error('Subscription error:', error);
          setError('Subscription error occurred');
        },
      }
    );

    return unsubscribe;
  }, [visualizationId]);

  return {
    status,
    output,
    error,
    html,
    clearOutput: () => setOutput([]),
    clearError: () => setError(null),
  };
};
