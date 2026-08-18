import type { CharacterState, EntityRef, NpcMemory, NpcState } from '../domain/types.js';
import type { GameEvent } from '../domain/events.js';
import type { WorldRepository } from '../ports/repository.js';
import type { LocationDetail } from '../world/stateModel.js';
import type { StructuredIntent } from '../intent/schemas.js';

/**
 * Everything an action handler needs. Context is assembled by the GameEngine
 * from repository reads; the AI layer never sees or builds this.
 */
export interface ActionContext {
  repo: WorldRepository;
  character: CharacterState;
  location: LocationDetail;
  npcsHere: NpcState[];
  charactersHere: CharacterState[];
  /** Monotonic world time at the start of this execution. */
  worldTime: number;
  now(): Date;
  /** Engine-owned event factory: stamps actor/location/witnesses and ids it. */
  event(type: string, init?: { target?: EntityRef; data?: Record<string, unknown> }): GameEvent;
  /** Mark a later event's witnesses explicitly (rarely needed; engine stamps present actors). */
  addWitness(event: GameEvent, ref: EntityRef): void;
}

/** What a single action produced. Everything is data, never a socket or DB call. */
export interface ActionExecution {
  ok: boolean;
  message: string;
  /** Full updated character when the world changed. */
  character?: CharacterState;
  events: GameEvent[];
  memories: NpcMemory[];
  roomVisible: boolean;
  facts: Record<string, unknown>;
}

export interface GameAction {
  /** Matches `StructuredIntent.action` (+ the engine's implicit `unhandled`). */
  name: string;
  execute(ctx: ActionContext, intent: StructuredIntent): ActionExecution;
}