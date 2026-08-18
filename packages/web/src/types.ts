/** Wire-types for the ALTRVERSE game server. Mirrors transport/dto.ts. */

export interface CharacterView {
  id: string;
  name: string;
  health: number;
  maxHealth: number;
  vitality: number;
  maxVitality: number;
  money: number;
  locationId: string;
  attributes: Record<string, number>;
  skills: { name: string; level: number }[];
}

export interface ActorView {
  id: string;
  kind: 'npc' | 'player';
  name: string;
  title: string | null;
  tier?: number;
  online?: boolean;
}

export interface RoomView {
  location: { id: string; name: string; kind: string; description: string };
  actors: ActorView[];
  exits: { direction: string; to: string; toLocationId: string }[];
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
  events: { type: string; at: string; actor: { name: string } | null; target: { name: string } | null }[];
}

export interface WorldSpeakPayload {
  name: string;
  text: string | null;
  target: string | null;
}

export interface WorldPresencePayload {
  name: string;
}