import type { StructuredIntent } from '../intent/schemas.js';
import type { CharacterState, NpcMemory } from '../domain/types.js';
import type { GameEvent } from '../domain/events.js';

/**
 * The factual result of a single engine execution.
 *
 * GameService persists `character`/`events`/`memories` through the repository,
 * then hands this to the AI provider for narration. The AI receives facts, not
 * database handles.
 */
export interface EngineExecution {
  ok: boolean;
  /** Deterministic, engine-authored summary (the truth). */
  message: string;
  intent: StructuredIntent;
  /** Full updated character state when the world changed, else null. */
  character: CharacterState | null;
  events: GameEvent[];
  memories: NpcMemory[];
  /** Whether other players present should see a `world:update`. */
  roomVisible: boolean;
  /** Machine-readable context for the narrator (never guards state changes). */
  facts: Record<string, unknown>;
}