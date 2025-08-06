import { EventEmitter } from "events";

// Type-safe event emitter implementation
export class TypedEventEmitter<TEventMap extends Record<string, any>> {
  private emitter = new EventEmitter();

  on<K extends keyof TEventMap>(
    event: K,
    listener: (payload: TEventMap[K]) => void
  ): this {
    this.emitter.on(event as string, listener);
    return this;
  }

  off<K extends keyof TEventMap>(
    event: K,
    listener: (payload: TEventMap[K]) => void
  ): this {
    this.emitter.off(event as string, listener);
    return this;
  }

  emit<K extends keyof TEventMap>(
    event: K,
    payload: TEventMap[K]
  ): boolean {
    return this.emitter.emit(event as string, payload);
  }

  once<K extends keyof TEventMap>(
    event: K,
    listener: (payload: TEventMap[K]) => void
  ): this {
    this.emitter.once(event as string, listener);
    return this;
  }

  removeAllListeners<K extends keyof TEventMap>(event?: K): this {
    if (event) {
      this.emitter.removeAllListeners(event as string);
    } else {
      this.emitter.removeAllListeners();
    }
    return this;
  }

  listenerCount<K extends keyof TEventMap>(event: K): number {
    return this.emitter.listenerCount(event as string);
  }
}