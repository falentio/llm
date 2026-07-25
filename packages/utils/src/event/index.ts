declare const _eventTypeBrandSymbol: unique symbol;

export type EventName<T> = string & { [_eventTypeBrandSymbol]: T };

export type UnlistenFn = () => void;

export function createEvent<T>(name: string): EventName<T> {
  return name as EventName<T>;
}

export class EventEmitter {
  #listeners = new Map<string, Set<(data: unknown) => unknown | Promise<unknown>>>();
  #errorHandlers = new Set<(error: unknown, event: string) => void>();

  emit<T>(name: EventName<T>, data: NoInfer<T>): void {
    const handlers = this.#listeners.get(name);
    if (!handlers) return;
    for (const handler of handlers) {
      Promise.resolve()
        .then(() => handler(data))
        .catch((error: unknown) => {
          for (const errorHandler of this.#errorHandlers) {
            try {
              errorHandler(error, name);
            } catch {}
          }
        });
    }
  }

  on<T>(
    name: EventName<T>,
    callback: (data: NoInfer<T>) => unknown | Promise<unknown>,
  ): UnlistenFn {
    if (!this.#listeners.has(name)) {
      this.#listeners.set(name, new Set());
    }
    this.#listeners.get(name)!.add(callback as (data: unknown) => unknown | Promise<unknown>);
    return () => {
      const handlers = this.#listeners.get(name);
      if (!handlers) return;
      handlers.delete(callback as (data: unknown) => unknown | Promise<unknown>);
      if (handlers.size === 0) {
        this.#listeners.delete(name);
      }
    };
  }

  onError(callback: (error: unknown, event: string) => void): UnlistenFn {
    this.#errorHandlers.add(callback);
    return () => {
      this.#errorHandlers.delete(callback);
    };
  }
}
