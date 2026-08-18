import type { EntityId } from '../domain/types.js';

/** Immutable meta about the single world. */
export interface WorldMeta {
  id: EntityId;
  name: string;
  regionId: EntityId;
  townId: EntityId;
  /** Default place new characters appear. */
  startingLocationId: EntityId;
}

export interface ExitInfo {
  toLocationId: EntityId;
  toName: string;
  direction: string;
}

/** Everything the engine reads about a location to make decisions. */
export interface LocationDetail {
  id: EntityId;
  districtId: EntityId;
  townId: EntityId;
  name: string;
  description: string;
  kind: string;
  exits: ExitInfo[];
  /** Optional flavor for high-perception observers: things one notices glancing around. */
  perceptionHint: string | null;
}

export interface DistrictInfo {
  id: EntityId;
  townId: EntityId;
  name: string;
  description: string;
}