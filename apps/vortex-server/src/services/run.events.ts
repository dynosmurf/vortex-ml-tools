import { TypedEventEmitter } from "../utils/typed-event-emitter";
import { Run } from "../entities/run.entity";

export interface DomainEvent<TPayload> {
  eventType: string;
  timestamp: string;
  payload: TPayload;
  version: number;
}

interface RunCreatedPayload {
  run: Run;
}

interface RunUpdatedPayload {
  run: Run;
}

interface RunDeletedPayload {
  run: Run;
}

interface RunExecutionStartPayload {
  run: Run;
}

interface RunExecutionFinishPayload {
    run: Run;
}

// Define the events that can be emitted with their payload types
export interface RunServiceEventMap {
  "run.created": DomainEvent<RunCreatedPayload>;
  "run.updated": DomainEvent<RunUpdatedPayload>;
  "run.deleted": DomainEvent<RunDeletedPayload>;
  "run.execution_start": DomainEvent<RunExecutionStartPayload>;
  "run.execution_finish": DomainEvent<RunExecutionFinishPayload>;
}

// Convenience class for the run service event emitter
export class RunServiceEventEmitter extends TypedEventEmitter<RunServiceEventMap> {

  public async emitCreateEvent(run: Run) {
    this.emit("run.created", {
      eventType: "run.created",
      payload: { run },
      timestamp: new Date().toISOString(),
      version: 1,
    });
  }

  public async emitUpdateEvent(run: Run) {
    this.emit("run.updated", {
      eventType: "run.updated", 
      payload: { run },
      timestamp: new Date().toISOString(),
      version: 1,
    });
  }

  public async emitExecutionStartEvent(run: Run) {
    this.emit("run.execution_start", {
      eventType: "run.execution_start", 
      payload: { run },
      timestamp: new Date().toISOString(),
      version: 1,
    });
  }

  public async emitExecutionFinishEvent(run: Run) {
    this.emit("run.execution_finish", {
      eventType: "run.execution_finish", 
      payload: { run },
      timestamp: new Date().toISOString(),
      version: 1,
    });
  }

  public async emitDeleteEvent(run: Run) {
    this.emit("run.deleted", {
      eventType: "run.deleted",
      payload: { run },
      timestamp: new Date().toISOString(),
      version: 1,
    });
  }
}
