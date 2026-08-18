import { EventType, type GameEvent } from '../domain/events.js';
import type { NpcMemory } from '../domain/types.js';
import type { ActionContext } from '../actions/action.js';

/**
 * The "world remembers" reactor.
 *
 * Deterministically derives what nearby NPCs retain from the events that just
 * happened. Cheap and structured — an LLM summarize step may later condense
 * these rows, but recollection itself is a rule, not a prompt.
 */
export function reactToEvents(events: readonly GameEvent[], ctx: ActionContext): NpcMemory[] {
  const memories: NpcMemory[] = [];
  for (const event of events) {
    if (event.type === EventType.PLAYER_SPOKE) {
      memories.push(...memoriesFromSpeech(event, ctx));
    } else if (event.type === EventType.CHARACTER_ENTERED_WORLD) {
      memories.push(...memoriesFromArrival(event, ctx));
    }
  }
  return dedupe(memories);
}

function memoriesFromSpeech(event: GameEvent, ctx: ActionContext): NpcMemory[] {
  const text = typeof event.data.text === 'string' ? event.data.text : '';
  const speakerName = event.actor?.name ?? 'A stranger';
  const targetedAt = event.target?.id;

  const out: NpcMemory[] = [];
  for (const npc of ctx.npcsHere) {
    if (npc.id === event.actor?.id) continue;
    const addressed = targetedAt === undefined || targetedAt === npc.id;
    out.push({
      npcId: npc.id,
      characterId: ctx.character.id,
      category: 'speech',
      text: addressed
        ? `${speakerName} told ${npc.name}: “${text}”`
        : `${speakerName} said in ${npc.name}'s hearing: “${text}”`,
      importance: targetedAt === undefined ? 2 : targetedAt === npc.id ? 4 : 1,
      at: event.at,
      worldTime: event.worldTime,
    });
  }
  return out;
}

function memoriesFromArrival(event: GameEvent, ctx: ActionContext): NpcMemory[] {
  const out: NpcMemory[] = [];
  for (const npc of ctx.npcsHere) {
    if (!npc) continue;
    out.push({
      npcId: npc.id,
      characterId: ctx.character.id,
      category: 'event',
      text: `${event.actor?.name ?? 'A stranger'} arrived in town.`,
      importance: 1,
      at: event.at,
      worldTime: event.worldTime,
    });
  }
  return out;
}

function dedupe(memories: NpcMemory[]): NpcMemory[] {
  const seen = new Set<string>();
  const out: NpcMemory[] = [];
  for (const m of memories) {
    const key = `${m.npcId}:${m.characterId}:${m.category}:${m.text}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(m);
  }
  return out;
}