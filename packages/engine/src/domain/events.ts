import type { EntityId, EntityRef } from './types.js';

/** Event type constants. The event log is the world's single factual record. */
export const EventType = {
  WORLD_CREATED: 'WORLD_CREATED',
  CHARACTER_CREATED: 'CHARACTER_CREATED',
  CHARACTER_ENTERED_WORLD: 'CHARACTER_ENTERED_WORLD',
  PLAYER_CONNECTED: 'PLAYER_CONNECTED',
  PLAYER_MOVED: 'PLAYER_MOVED',
  PLAYER_SPOKE: 'PLAYER_SPOKE',
  PLAYER_LOOKED: 'PLAYER_LOOKED',
  NPC_MEMORY_GAINED: 'NPC_MEMORY_GAINED',
} as const;
export type GameEventType = (typeof EventType)[keyof typeof EventType] | string;

export interface GameEvent {
  id: EntityId;
  type: string;
  /** Monotonic simulation time; every committed event has a distinct value. */
  worldTime: number;
  /** Wall-clock ISO timestamp. */
  at: string;
  actor: EntityRef | null;
  target: EntityRef | null;
  locationId: EntityId | null;
  /** Entity refs that observed this event (stamped by the engine at execution). */
  witnesses: EntityRef[];
  data: Record<string, unknown>;
}

export interface EventFactory {
  (type: string, init?: { target?: EntityRef; locationId?: EntityId | null; witnesses?: EntityRef[]; data?: Record<string, unknown> }): GameEvent;
}