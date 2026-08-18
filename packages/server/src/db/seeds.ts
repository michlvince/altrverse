import { worldOne } from '@altrverse/engine';
import type { Db } from './client.js';
import * as schema from './schema.js';

/** Seed the canonical world (WORLD ONE) exactly once. Idempotent. */
export async function seedWorldIfEmpty(db: Db): Promise<{ seeded: boolean }> {
  const existing = db.select().from(schema.worldMeta).all();
  if (existing.length > 0) {
    return { seeded: false };
  }

  const w = worldOne.world;
  db.insert(schema.worldMeta)
    .values({
      id: w.id,
      name: w.name,
      regionId: w.regionId,
      townId: w.townId,
      startingLocationId: w.startingLocationId,
      worldTime: 1,
    })
    .run();

  db.insert(schema.regions)
    .values(worldOne.regions.map((r) => ({ id: r.id, name: r.name })))
    .run();
  db.insert(schema.towns)
    .values(worldOne.towns.map((t) => ({ id: t.id, regionId: t.regionId, name: t.name, description: t.description })))
    .run();
  db.insert(schema.districts)
    .values(worldOne.districts.map((d) => ({ id: d.id, townId: d.townId, name: d.name, description: d.description })))
    .run();
  db.insert(schema.locations)
    .values(
      worldOne.locations.map((l) => ({
        id: l.id,
        districtId: l.districtId,
        townId: w.townId,
        name: l.name,
        kind: l.kind,
        description: l.description,
        perceptionHint: l.perceptionHint ?? null,
      })),
    )
    .run();
  worldOne.exits.forEach((e, i) => {
    db.insert(schema.locationExits)
      .values({ id: `exit_${e.from}_${i}`, fromLocationId: e.from, toLocationId: e.to, direction: e.direction })
      .run();
  });
  db.insert(schema.npcs)
    .values(
      worldOne.npcs.map((n) => ({
        id: n.id,
        locationId: n.locationId,
        name: n.name,
        title: n.title,
        tier: n.tier,
        description: n.description,
        personality: n.personality,
      })),
    )
    .run();

  return { seeded: true };
}

export async function isWorldSeeded(db: Db): Promise<boolean> {
  const rows = db.select().from(schema.worldMeta).all();
  return rows.length > 0;
}

/** Assertion helper: the MVP owns exactly one world. */
export async function assertSingleWorld(db: Db): Promise<void> {
  const rows = db.select().from(schema.worldMeta).all();
  if (rows.length > 1) {
    throw new Error('Multiple world records detected; expected exactly one.');
  }
}