import type { CharacterState, NpcMemory, NpcState } from '../domain/types.js';
import type { GameEvent } from '../domain/events.js';
import type { LocationDetail, WorldMeta } from '../world/stateModel.js';

/**
 * Everything the engine may read or write about the persistent world.
 *
 * The engine never imports a database library; concrete implementations
 * (Drizzle/SQLite, in-memory for tests, a future simulation script) satisfy
 * this port. Atomicity is enforced by the caller (GameService) beginning and
 * committing a repository transaction around the engine's execution.
 */
export interface WorldRepository {
  // ---- reads --------------------------------------------------------------
  getWorldMeta(): Promise<WorldMeta | null>;

  getLocation(locationId: string): Promise<LocationDetail | null>;
  getLocationByName(name: string): Promise<LocationDetail | null>;

  getCharacter(characterId: string): Promise<CharacterState | null>;
  getCharacterByPlayerId(playerId: string): Promise<CharacterState | null>;

  listNpcsAt(locationId: string): Promise<NpcState[]>;
  listCharactersAt(locationId: string): Promise<CharacterState[]>;

  listMemories(npcId: string, characterId: string): Promise<NpcMemory[]>;

  /** Current monotonic world time (a counter). */
  getWorldTime(): Promise<number>;

  // ---- writes -------------------------------------------------------------
  createCharacter(input: {
    playerId: string;
    name: string;
    locationId: string;
    money: number;
    attributes: CharacterState['attributes'];
    skills: CharacterState['skills'];
    traits: string[];
    health: number;
    maxHealth: number;
    vitality: number;
    maxVitality: number;
  }): Promise<CharacterState>;

  /** Full-state upsert; only an engine-computed CharacterState may be passed. */
  saveCharacter(state: CharacterState): Promise<void>;

  appendEvents(events: GameEvent[]): Promise<void>;
  appendMemories(memories: NpcMemory[]): Promise<void>;

  /** Advance the world clock by one and return the new value. */
  advanceWorldTime(): Promise<number>;
}