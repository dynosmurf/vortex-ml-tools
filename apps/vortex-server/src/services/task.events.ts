import { TypedEventEmitter } from "../utils/typed-event-emitter";
import { Task } from "../entities/task.entity";

export interface DomainEvent<TPayload> {
  eventType: string;
  timestamp: string;
  payload: TPayload;
  version: number;
}

interface TaskCreatedPayload {
  task: Task;
}

interface TaskUpdatedPayload {
  task: Task;
}

interface TaskDeletedPayload {
  task: Task;
}

interface TaskExecutionPayload {
  taskId: number;
  status: 'executing' | 'completed' | 'error';
  error?: string;
}

// Define the events that can be emitted with their payload types
export interface TaskServiceEventMap {
  "task.created": DomainEvent<TaskCreatedPayload>;
  "task.updated": DomainEvent<TaskUpdatedPayload>;
  "task.deleted": DomainEvent<TaskDeletedPayload>;
  "task.execution": DomainEvent<TaskExecutionPayload>;
}

// Convenience type for the task service event emitter
export type TaskEventEmitter = TypedEventEmitter<TaskServiceEventMap>;

// Convenience class for the task service event emitter
export class TaskServiceEventEmitter extends TypedEventEmitter<TaskServiceEventMap> {

  public async emitCreateEvent(task: Task) {
    this.emit("task.created", {
      eventType: "task.created",
      payload: { task },
      timestamp: new Date().toISOString(),
      version: 1,
    });
  }

  public async emitUpdateEvent(task: Task) {
    this.emit("task.updated", {
      eventType: "task.updated", 
      payload: { task },
      timestamp: new Date().toISOString(),
      version: 1,
    });
  }

  public async emitDeleteEvent(task: Task) {
    this.emit("task.deleted", {
      eventType: "task.deleted",
      payload: { task },
      timestamp: new Date().toISOString(),
      version: 1,
    });
  }
}
