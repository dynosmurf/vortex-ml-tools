import { EventEmitter } from 'events';

export interface VizExecutionEvent {
  vizId: number;
  type: 'status' | 'output' | 'error' | 'completed';
  data: {
    status?: 'executing' | 'completed' | 'error';
    output?: string;
    error?: string;
    html?: string;
  };
  timestamp: Date;
}

export interface TaskExecutionEvent {
  taskId: number;
  type: 'status' | 'output' | 'error' | 'completed';
  data: {
    status?: 'executing' | 'completed' | 'error';
    output?: string;
    error?: string;
  };
  timestamp: Date;
}

class VizEventEmitter extends EventEmitter {
  emitVizEvent(event: VizExecutionEvent) {
    console.log(`🎉 Emitting event for viz ${event.vizId}, type: ${event.type}, listeners: ${this.listenerCount(`viz:${event.vizId}`)}`);
    this.emit(`viz:${event.vizId}`, event);
    this.emit('viz:all', event);
  }

  subscribeToViz(vizId: number, callback: (event: VizExecutionEvent) => void) {
    console.log(`📝 Subscribing to viz ${vizId}`);
    this.on(`viz:${vizId}`, callback);
    return () => {
      console.log(`🗑️ Unsubscribing from viz ${vizId}`);
      this.off(`viz:${vizId}`, callback);
    };
  }

  subscribeToAllVizs(callback: (event: VizExecutionEvent) => void) {
    console.log(`📝 Subscribing to all vizs`);
    this.on('viz:all', callback);
    return () => {
      console.log(`🗑️ Unsubscribing from all vizs`);
      this.off('viz:all', callback);
    };
  }
}

export const vizEventEmitter = new VizEventEmitter();

class TaskEventEmitter extends EventEmitter {
  emitTaskEvent(event: TaskExecutionEvent) {
    console.log(`🎉 Emitting event for dataset task ${event.taskId}, type: ${event.type}, listeners: ${this.listenerCount(`task:${event.taskId}`)}`);
    this.emit(`task:${event.taskId}`, event);
    this.emit('task:all', event);
  }

  subscribeToTask(taskId: number, callback: (event: TaskExecutionEvent) => void) {
    console.log(`📝 Subscribing to dataset task ${taskId}`);
    this.on(`task:${taskId}`, callback);
    return () => {
      console.log(`🗑️ Unsubscribing from dataset task ${taskId}`);
      this.off(`task:${taskId}`, callback);
    };
  }

  subscribeToAllTasks(callback: (event: TaskExecutionEvent) => void) {
    console.log(`📝 Subscribing to all dataset tasks`);
    this.on('task:all', callback);
    return () => {
      console.log(`🗑️ Unsubscribing from all dataset tasks`);
      this.off('task:all', callback);
    };
  }
}

export const taskEventEmitter = new TaskEventEmitter();
