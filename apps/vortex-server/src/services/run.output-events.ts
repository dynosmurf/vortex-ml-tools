import { TypedEventEmitter } from "../utils/typed-event-emitter";

export interface DomainEvent<TPayload> {
  eventType: string;
  payload: TPayload;
  runId: number;
  version: number;
}

interface StdOutPayload {
  line: string;
}

interface StdErrPayload {
  line: string;
}

interface StatusPayload {
  status: 'starting' | 'stopping'
}

// Define the events that can be emitted with their payload types
export interface RunOutputEventMap {
  "run.output.stdout": DomainEvent<StdOutPayload>;
  "run.output.stderr": DomainEvent<StdErrPayload>;
  "run.output.status": DomainEvent<StatusPayload>;
}

// Convenience class for the run service event emitter
export class RunOutputEventEmitter extends TypedEventEmitter<RunOutputEventMap> {

  public async emitStdOutEvent(runId: number, line: string) {
    this.emit("run.output.stdout", {
      eventType: "run.output.stdout",
      payload: { line },
      runId, 
      version: 1,
    });
  }

  public async emitStdErrEvent(runId: number, line: string) {
    this.emit("run.output.stderr", {
      eventType: "run.output.stderr",
      payload: { line },
      runId, 
      version: 1,
    });
  }

  public async emitStatusEvent(runId: number, status: StatusPayload["status"]) {
    this.emit("run.output.status", {
      eventType: "run.output.status", 
      payload: { status },
      runId,
      version: 1,
    });
  }
}
