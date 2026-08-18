import type {
  CharacterState,
  NpcMemory,
  NpcState,
} from '../domain/types.js';
import type { GameEvent } from '../domain/events.js';
import type { WorldRepository } from '../ports/repository.js';
import type { ExitInfo, LocationDetail, WorldMeta } from '../world/stateModel.js';
import { worldOne } from '../content/worldOne.js';

/**
 * In-memory WorldRepository, built from the canonical world seed.
 * Used by tests, simulation scripts, and development mode: the engine cannot
 * tell this apart from the SQLite repository.
 */
export class InMemoryRepository implements WorldRepository {
  readonly meta: WorldMeta;
  private locations = new Map<string, LocationDetail>();
  private characters = new Map<string, CharacterState>();
  private npcs = new Map<string, NpcState>();
  private memories: NpcMemory[] = [];
  private events: GameEvent[] = [];
  private worldTime = 1;

  constructor() {
    this.meta = {
      id: worldOne.world.id,
      name: worldOne.world.name,
      regionId: worldOne.world.regionId,
      townId: worldOne.world.townId,
      startingLocationId: worldOne.world.startingLocationId,
    };

    const locationNames = new Map(worldOne.locations.map((l) => [l.id, l.name]));
    for (const l of worldOne.locations) {
      const exits: ExitInfo[] = worldOne.exits
        .filter((e) => e.from === l.id)
        .map((e) => ({
          toLocationId: e.to,
          toName: locationNames.get(e.to) ?? e.to,
          direction: e.direction,
        }));
      this.locations.set(l.id, {
        id: l.id,
        districtId: l.districtId,
        townId: worldOne.world.townId,
        name: l.name,
        description: l.description,
        kind: l.kind,
        exits,
        perceptionHint: l.perceptionHint ?? null,
      });
    }

    for (const n of worldOne.npcs) {
      this.npcs.set(n.id, {
        id: n.id,
        locationId: n.locationId,
        name: n.name,
        title: n.title,
        tier: n.tier,
        description: n.description,
        personality: n.personality,
      });
    }
  }

  // ---- reads ----
  async getWorldMeta(): Promise<WorldMeta | null> {
    return this.meta;
  }
  async getLocation(locationId: string): Promise<LocationDetail | null> {
    return this.locations.get(locationId) ?? null;
  }
  async getLocationByName(name: string): Promise<LocationDetail | null> {
    const q = name.toLowerCase().trim();
    for (const l of this.locations.values()) {
      if (l.name.toLowerCase() === q || l.name.toLowerCase().includes(q)) return l;
    }
    return null;
  }
  async getCharacter(characterId: string): Promise<CharacterState | null> {
    return this.characters.get(characterId) ?? null;
  }
  async getCharacterByPlayerId(playerId: string): Promise<CharacterState | null> {
    for (const c of this.characters.values()) if (c.playerId === playerId) return c;
    return null;
  }
  async listNpcsAt(locationId: string): Promise<NpcState[]> {
    return [...this.npcs.values()].filter((n) => n.locationId === locationId);
  }
  async listCharactersAt(locationId: string): Promise<CharacterState[]> {
    return [...this.characters.values()].filter((c) => c.locationId === locationId);
  }
  async listMemories(npcId: string, characterId: string): Promise<NpcMemory[]> {
    return this.memories.filter((m) => m.npcId === npcId && m.characterId === characterId);
  }
  async getWorldTime(): Promise<number> {
    return this.worldTime;
  }

  // ---- writes ----
  async createCharacter(input: {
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
  }): Promise<CharacterState> {
    const character: CharacterState = {
      id: `char_${input.playerId}`,
      playerId: input.playerId,
      name: input.name,
      locationId: input.locationId,
      health: input.health,
      maxHealth: input.maxHealth,
      vitality: input.vitality,
      maxVitality: input.maxVitality,
      money: input.money,
      attributes: input.attributes,
      skills: input.skills,
      traits: input.traits,
    };
    this.characters.set(character.id, character);
    return character;
  }
  async saveCharacter(state: CharacterState): Promise<void> {
    this.characters.set(state.id, state);
  }
  async appendEvents(events: GameEvent[]): Promise<void> {
    this.events.push(...events);
  }
  async appendMemories(memories: NpcMemory[]): Promise<void> {
    this.memories.push(...memories);
  }
  async advanceWorldTime(): Promise<number> {
    this.worldTime += 1;
    return this.worldTime;
  }

  /** Test helpers -------------------------------------------------------- */
  get allEvents(): readonly GameEvent[] {
    return this.events;
  }
  get allMemories(): readonly NpcMemory[] {
    return this.memories;
  }
  get locationList(): LocationDetail[] {
    return [...this.locations.values()];
  }
}