import { EventEmitter } from 'events';

export interface VisualizationExecutionEvent {
  visualizationId: number;
  type: 'status' | 'output' | 'error' | 'completed';
  data: {
    status?: 'executing' | 'completed' | 'error';
    output?: string;
    error?: string;
    html?: string;
  };
  timestamp: Date;
}

export interface DatasetTaskExecutionEvent {
  taskId: number;
  type: 'status' | 'output' | 'error' | 'completed';
  data: {
    status?: 'executing' | 'completed' | 'error';
    output?: string;
    error?: string;
  };
  timestamp: Date;
}

class VisualizationEventEmitter extends EventEmitter {
  emitVisualizationEvent(event: VisualizationExecutionEvent) {
    console.log(`🎉 Emitting event for visualization ${event.visualizationId}, type: ${event.type}, listeners: ${this.listenerCount(`visualization:${event.visualizationId}`)}`);
    this.emit(`visualization:${event.visualizationId}`, event);
    this.emit('visualization:all', event);
  }

  subscribeToVisualization(visualizationId: number, callback: (event: VisualizationExecutionEvent) => void) {
    console.log(`📝 Subscribing to visualization ${visualizationId}`);
    this.on(`visualization:${visualizationId}`, callback);
    return () => {
      console.log(`🗑️ Unsubscribing from visualization ${visualizationId}`);
      this.off(`visualization:${visualizationId}`, callback);
    };
  }

  subscribeToAllVisualizations(callback: (event: VisualizationExecutionEvent) => void) {
    console.log(`📝 Subscribing to all visualizations`);
    this.on('visualization:all', callback);
    return () => {
      console.log(`🗑️ Unsubscribing from all visualizations`);
      this.off('visualization:all', callback);
    };
  }
}

export const visualizationEventEmitter = new VisualizationEventEmitter();

class DatasetTaskEventEmitter extends EventEmitter {
  emitDatasetTaskEvent(event: DatasetTaskExecutionEvent) {
    console.log(`🎉 Emitting event for dataset task ${event.taskId}, type: ${event.type}, listeners: ${this.listenerCount(`task:${event.taskId}`)}`);
    this.emit(`task:${event.taskId}`, event);
    this.emit('task:all', event);
  }

  subscribeToDatasetTask(taskId: number, callback: (event: DatasetTaskExecutionEvent) => void) {
    console.log(`📝 Subscribing to dataset task ${taskId}`);
    this.on(`task:${taskId}`, callback);
    return () => {
      console.log(`🗑️ Unsubscribing from dataset task ${taskId}`);
      this.off(`task:${taskId}`, callback);
    };
  }

  subscribeToAllDatasetTasks(callback: (event: DatasetTaskExecutionEvent) => void) {
    console.log(`📝 Subscribing to all dataset tasks`);
    this.on('task:all', callback);
    return () => {
      console.log(`🗑️ Unsubscribing from all dataset tasks`);
      this.off('task:all', callback);
    };
  }
}

export const datasetTaskEventEmitter = new DatasetTaskEventEmitter();
