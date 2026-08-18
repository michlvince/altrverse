import { eq, desc, and, sql } from 'drizzle-orm';
import {
  newId,
  type CharacterState,
  type EntityRef,
  type GameEvent,
  type NpcMemory,
  type NpcState,
  type WorldMeta,
  type LocationDetail,
  type WorldRepository,
} from '@altrverse/engine';
import type { Db } from './client.js';
import * as schema from './schema.js';

type CharacterRow = typeof schema.characters.$inferSelect;
type MemoryRow = typeof schema.npcMemories.$inferSelect;

function parseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** Drizzle implementation of the engine's WorldRepository. */
export class DrizzleWorldRepository implements WorldRepository {
  constructor(private readonly db: Db) {}

  // ---- reads --------------------------------------------------------------
  async getWorldMeta(): Promise<WorldMeta | null> {
    const row = this.db.select().from(schema.worldMeta).get();
    return row
      ? {
          id: row.id,
          name: row.name,
          regionId: row.regionId,
          townId: row.townId,
          startingLocationId: row.startingLocationId,
        }
      : null;
  }

  async getLocation(locationId: string): Promise<LocationDetail | null> {
    const row = this.db.select().from(schema.locations).where(eq(schema.locations.id, locationId)).get();
    if (!row) return null;
    const exitRows = this.db
      .select()
      .from(schema.locationExits)
      .where(eq(schema.locationExits.fromLocationId, locationId))
      .all();
    const toNames = new Map(
      this.db
        .select({ id: schema.locations.id, name: schema.locations.name })
        .from(schema.locations)
        .all()
        .map((l) => [l.id, l.name]),
    );
    const exits = exitRows.map((e) => ({
      toLocationId: e.toLocationId,
      toName: toNames.get(e.toLocationId) ?? e.toLocationId,
      direction: e.direction,
    }));
    return {
      id: row.id,
      districtId: row.districtId,
      townId: row.townId,
      name: row.name,
      description: row.description,
      kind: row.kind,
      exits,
      perceptionHint: row.perceptionHint ?? null,
    };
  }

  async getLocationByName(name: string): Promise<LocationDetail | null> {
    const rows = this.db.select().from(schema.locations).all();
    const q = name.toLowerCase().trim();
    const matched =
      rows.find((l) => l.name.toLowerCase() === q) ??
      rows.find((l) => l.name.toLowerCase().includes(q));
    return matched ? this.getLocation(matched.id) : null;
  }

  async getCharacter(characterId: string): Promise<CharacterState | null> {
    const row = this.db.select().from(schema.characters).where(eq(schema.characters.id, characterId)).get();
    if (!row) return null;
    return this.characterFromRow(row);
  }

  async getCharacterByPlayerId(playerId: string): Promise<CharacterState | null> {
    const row = this.db.select().from(schema.characters).where(eq(schema.characters.playerId, playerId)).get();
    return row ? this.characterFromRow(row) : null;
  }

  async listNpcsAt(locationId: string): Promise<NpcState[]> {
    const rows = this.db.select().from(schema.npcs).where(eq(schema.npcs.locationId, locationId)).all();
    return rows.map((n) => ({
      id: n.id,
      locationId: n.locationId,
      name: n.name,
      title: n.title,
      tier: n.tier as NpcState['tier'],
      description: n.description,
      personality: n.personality,
    }));
  }

  async listCharactersAt(locationId: string): Promise<CharacterState[]> {
    const rows = this.db.select().from(schema.characters).where(eq(schema.characters.locationId, locationId)).all();
    const out: CharacterState[] = [];
    for (const row of rows) out.push(await this.characterFromRow(row));
    return out;
  }

  async listMemories(npcId: string, characterId: string): Promise<NpcMemory[]> {
    const rows = this.db
      .select()
      .from(schema.npcMemories)
      .where(and(eq(schema.npcMemories.npcId, npcId), eq(schema.npcMemories.characterId, characterId)))
      .orderBy(desc(schema.npcMemories.worldTime))
      .limit(50)
      .all();
    return rows.map((row) => this.memoryFromRow(row));
  }

  async getWorldTime(): Promise<number> {
    const row = this.db.select({ worldTime: schema.worldMeta.worldTime }).from(schema.worldMeta).get();
    return row?.worldTime ?? 1;
  }

  // ---- writes -------------------------------------------------------------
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
    const id = newId('char');
    this.db.transaction((tx) => {
      tx.insert(schema.characters)
        .values({
          id,
          playerId: input.playerId,
          name: input.name,
          locationId: input.locationId,
          health: input.health,
          maxHealth: input.maxHealth,
          vitality: input.vitality,
          maxVitality: input.maxVitality,
          money: input.money,
          traits: JSON.stringify(input.traits),
        })
        .run();
      tx.insert(schema.attributes)
        .values(
          (Object.entries(input.attributes) as [string, number][]).map(([name, value]) => ({
            characterId: id,
            name,
            value,
          })),
        )
        .run();
      tx.insert(schema.skills)
        .values(input.skills.map((s) => ({ characterId: id, name: s.name, level: s.level, xp: s.xp })))
        .run();
    });
    const created = await this.getCharacter(id);
    if (!created) throw new Error('Failed to create character.');
    return created;
  }

  async saveCharacter(state: CharacterState): Promise<void> {
    this.db.transaction((tx) => {
      tx.update(schema.characters)
        .set({
          name: state.name,
          locationId: state.locationId,
          health: state.health,
          maxHealth: state.maxHealth,
          vitality: state.vitality,
          maxVitality: state.maxVitality,
          money: state.money,
          traits: JSON.stringify(state.traits),
        })
        .where(eq(schema.characters.id, state.id))
        .run();
      tx.delete(schema.attributes).where(eq(schema.attributes.characterId, state.id)).run();
      tx.delete(schema.skills).where(eq(schema.skills.characterId, state.id)).run();
      tx.insert(schema.attributes)
        .values(
          (Object.entries(state.attributes) as [string, number][]).map(([name, value]) => ({
            characterId: state.id,
            name,
            value,
          })),
        )
        .run();
      tx.insert(schema.skills)
        .values(state.skills.map((s) => ({ characterId: state.id, name: s.name, level: s.level, xp: s.xp })))
        .run();
    });
  }

  async appendEvents(events: GameEvent[]): Promise<void> {
    if (events.length === 0) return;
    this.db
      .insert(schema.events)
      .values(
        events.map((e) => ({
          id: e.id,
          type: e.type,
          worldTime: e.worldTime,
          at: e.at,
          actorKind: e.actor?.kind ?? null,
          actorId: e.actor?.id ?? null,
          actorName: e.actor?.name ?? null,
          targetKind: e.target?.kind ?? null,
          targetId: e.target?.id ?? null,
          targetName: e.target?.name ?? null,
          locationId: e.locationId,
          witnesses: JSON.stringify(e.witnesses),
          data: JSON.stringify(e.data),
        })),
      )
      .run();
  }

  async appendMemories(memories: NpcMemory[]): Promise<void> {
    if (memories.length === 0) return;
    this.db
      .insert(schema.npcMemories)
      .values(
        memories.map((m) => ({
          id: newId('mem'),
          npcId: m.npcId,
          characterId: m.characterId,
          category: m.category,
          text: m.text,
          importance: m.importance,
          at: m.at,
          worldTime: m.worldTime,
          related: m.related ? JSON.stringify(m.related) : null,
        })),
      )
      .run();
  }

  async advanceWorldTime(): Promise<number> {
    const updated = this.db
      .update(schema.worldMeta)
      .set({ worldTime: sql`${schema.worldMeta.worldTime} + 1` })
      .where(eq(schema.worldMeta.id, schema.worldMeta.id))
      .returning()
      .get();
    return updated?.worldTime ?? 1;
  }

  private characterFromRow(row: CharacterRow): CharacterState {
    const attrs: CharacterState['attributes'] = {
      strength: 5,
      agility: 5,
      endurance: 5,
      intelligence: 5,
      perception: 5,
      presence: 5,
    };
    for (const a of this.db.select().from(schema.attributes).where(eq(schema.attributes.characterId, row.id)).all()) {
      attrs[a.name as keyof CharacterState['attributes']] = a.value;
    }
    const skills = this.db
      .select()
      .from(schema.skills)
      .where(eq(schema.skills.characterId, row.id))
      .all()
      .map((s): CharacterState['skills'][number] => ({ name: s.name as never, level: s.level, xp: s.xp }));
    return {
      id: row.id,
      playerId: row.playerId,
      name: row.name,
      locationId: row.locationId,
      health: row.health,
      maxHealth: row.maxHealth,
      vitality: row.vitality,
      maxVitality: row.maxVitality,
      money: row.money,
      attributes: attrs,
      skills,
      traits: parseJson<string[]>(row.traits, []),
    };
  }

  private memoryFromRow(row: MemoryRow): NpcMemory {
    return {
      npcId: row.npcId,
      characterId: row.characterId,
      category: row.category as NpcMemory['category'],
      text: row.text,
      importance: row.importance,
      at: row.at,
      worldTime: row.worldTime,
      related: row.related ? parseJson<EntityRef>(row.related, null as never) : undefined,
    };
  }
}