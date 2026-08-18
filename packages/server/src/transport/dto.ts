import type { AttributeName, EntityKind, SkillName } from '@altrverse/engine';

/** Contract between the game server and the web client (Socket.IO payloads). */

export interface CharacterView {
  id: string;
  name: string;
  health: number;
  maxHealth: number;
  vitality: number;
  maxVitality: number;
  money: number;
  locationId: string;
  attributes: Record<AttributeName, number>;
  skills: { name: SkillName; level: number }[];
}

export interface ActorView {
  id: string;
  kind: Exclude<EntityKind, 'player'> | 'player';
  name: string;
  title: string | null;
  tier?: number;
  /** True when a real session is attached to this character right now. */
  online?: boolean;
}

export interface ExitView {
  direction: string;
  to: string;
  toLocationId: string;
}

export interface RoomView {
  location: { id: string; name: string; kind: string; description: string };
  actors: ActorView[];
  exits: ExitView[];
}

export interface EventSummary {
  type: string;
  at: string;
  actor: { name: string } | null;
  target: { name: string } | null;
  data: Record<string, unknown>;
}

export interface LoginResultPayload {
  character: CharacterView;
  room: RoomView;
  narration: string;
}

export interface ActionResultPayload {
  ok: boolean;
  message: string;
  narrative: string;
  character?: CharacterView;
  room?: RoomView;
  events: EventSummary[];
}

export function toCharacterView(c: {
  id: string;
  name: string;
  health: number;
  maxHealth: number;
  vitality: number;
  maxVitality: number;
  money: number;
  locationId: string;
  attributes: Record<AttributeName, number>;
  skills: { name: SkillName; level: number }[];
}): CharacterView {
  return {
    id: c.id,
    name: c.name,
    health: c.health,
    maxHealth: c.maxHealth,
    vitality: c.vitality,
    maxVitality: c.maxVitality,
    money: c.money,
    locationId: c.locationId,
    attributes: { ...c.attributes },
    skills: c.skills.map((s) => ({ name: s.name, level: s.level })),
  };
}