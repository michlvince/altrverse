import { sqliteTable, text, integer, index, uniqueIndex, primaryKey } from 'drizzle-orm/sqlite-core';

/**
 * Thin, dialect-adjacent schema. The engine never sees this file; the
 * repository maps it to engine domain types. Swapping to PostgreSQL later =
 * migrating only this layer.
 */

export const worldMeta = sqliteTable('world_meta', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  regionId: text('region_id').notNull(),
  townId: text('town_id').notNull(),
  startingLocationId: text('starting_location_id').notNull(),
  worldTime: integer('world_time').notNull().default(1),
});

export const regions = sqliteTable('regions', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
});

export const towns = sqliteTable('towns', {
  id: text('id').primaryKey(),
  regionId: text('region_id').notNull(),
  name: text('name').notNull(),
  description: text('description').notNull(),
});

export const districts = sqliteTable('districts', {
  id: text('id').primaryKey(),
  townId: text('town_id').notNull(),
  name: text('name').notNull(),
  description: text('description').notNull(),
});

export const locations = sqliteTable(
  'locations',
  {
    id: text('id').primaryKey(),
    districtId: text('district_id').notNull(),
    townId: text('town_id').notNull(),
    name: text('name').notNull(),
    kind: text('kind').notNull(),
    description: text('description').notNull(),
    perceptionHint: text('perception_hint'),
  },
  (t) => [index('locations_district_idx').on(t.districtId)],
);

export const locationExits = sqliteTable(
  'location_exits',
  {
    id: text('id').primaryKey(),
    fromLocationId: text('from_location_id').notNull(),
    toLocationId: text('to_location_id').notNull(),
    direction: text('direction').notNull(),
  },
  (t) => [index('exits_from_idx').on(t.fromLocationId)],
);

/**
 * Note: User/Player accounts arrive with the authentication milestone. Until
 * then `characters.playerId` is the login identity (slug of the character name).
 */
export const characters = sqliteTable(
  'characters',
  {
    id: text('id').primaryKey(),
    playerId: text('player_id').notNull(),
    name: text('name').notNull(),
    locationId: text('location_id').notNull(),
    health: integer('health').notNull(),
    maxHealth: integer('max_health').notNull(),
    vitality: integer('vitality').notNull(),
    maxVitality: integer('max_vitality').notNull(),
    money: integer('money').notNull(),
    traits: text('traits').notNull().default('[]'),
  },
  (t) => [uniqueIndex('characters_player_idx').on(t.playerId)],
);

export const attributes = sqliteTable(
  'attributes',
  {
    characterId: text('character_id').notNull(),
    name: text('name').notNull(),
    value: integer('value').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.characterId, t.name] }),
    index('attributes_character_idx').on(t.characterId),
  ],
);

export const skills = sqliteTable(
  'skills',
  {
    characterId: text('character_id').notNull(),
    name: text('name').notNull(),
    level: integer('level').notNull(),
    xp: integer('xp').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.characterId, t.name] }),
    index('skills_character_idx').on(t.characterId),
  ],
);

export const npcs = sqliteTable(
  'npcs',
  {
    id: text('id').primaryKey(),
    locationId: text('location_id').notNull(),
    name: text('name').notNull(),
    title: text('title'),
    tier: integer('tier').notNull(),
    description: text('description'),
    personality: text('personality'),
  },
  (t) => [index('npcs_location_idx').on(t.locationId)],
);

export const npcMemories = sqliteTable(
  'npc_memories',
  {
    id: text('id').primaryKey(),
    npcId: text('npc_id').notNull(),
    characterId: text('character_id').notNull(),
    category: text('category').notNull(),
    text: text('text').notNull(),
    importance: integer('importance').notNull(),
    at: text('at').notNull(),
    worldTime: integer('world_time').notNull(),
    related: text('related'), // JSON EntityRef
  },
  (t) => [
    index('memories_npc_idx').on(t.npcId, t.characterId),
    index('memories_worldtime_idx').on(t.worldTime),
  ],
);

export const events = sqliteTable(
  'events',
  {
    id: text('id').primaryKey(),
    type: text('type').notNull(),
    worldTime: integer('world_time').notNull(),
    at: text('at').notNull(),
    actorKind: text('actor_kind'),
    actorId: text('actor_id'),
    actorName: text('actor_name'),
    targetKind: text('target_kind'),
    targetId: text('target_id'),
    targetName: text('target_name'),
    locationId: text('location_id'),
    witnesses: text('witnesses').notNull().default('[]'), // JSON EntityRef[]
    data: text('data').notNull().default('{}'), // JSON
  },
  (t) => [
    index('events_worldtime_idx').on(t.worldTime),
    index('events_location_idx').on(t.locationId),
    index('events_type_idx').on(t.type),
  ],
);

export type WorldMetaRow = typeof worldMeta.$inferSelect;
export type CharactersTable = typeof characters.$inferSelect;