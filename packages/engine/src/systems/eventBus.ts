import type { GameEvent } from '../domain/events.js';

export type EventListener = (event: GameEvent) => void;

/**
 * Synchronous, in-process event dispatch. The engine emits events, the bus
 * fans them out to deterministic reactors. No ordering surprises: listeners
 * run in subscription order, and reactors never mutate the event itself.
 */
export class EventBus {
  private listeners = new Map<string, Set<EventListener>>();
  private any: Set<EventListener> = new Set();

  on(type: string, listener: EventListener): void {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(listener);
  }

  onAny(listener: EventListener): void {
    this.any.add(listener);
  }

  dispatch(events: readonly GameEvent[]): void {
    for (const event of events) {
      for (const listener of this.any) listener(event);
      const byType = this.listeners.get(event.type);
      if (byType) for (const listener of byType) listener(event);
    }
  }
}