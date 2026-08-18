import { describe, expect, it } from 'vitest';
import {
  GameEngine,
  ActionRegistry,
  InMemoryRepository,
  type Clock,
  EventType,
  structuredIntentSchema,
  type StructuredIntent,
} from '../src/index.js';

const FIXED_TIME = new Date('2026-08-18T12:00:00.000Z');
const clock: Clock = { now: () => FIXED_TIME };

function makeEngine() {
  const repo = new InMemoryRepository();
  const engine = new GameEngine(new ActionRegistry(), repo, clock);
  return { repo, engine };
}

async function enterWorld(repo: InMemoryRepository, engine: GameEngine, name: string) {
  const result = await engine.enterWorld(`player_${name.toLowerCase()}`, name);
  await repo.appendEvents(result.events);
  await repo.appendMemories(result.memories);
  return result;
}

function intent(action: string, extra: Record<string, unknown> = {}): StructuredIntent {
  return structuredIntentSchema.parse({ action, ...extra });
}

describe('enterWorld', () => {
  it('creates a character at the starting location with seeded mechanics', async () => {
    const { repo, engine } = makeEngine();
    const { character, created } = await enterWorld(repo, engine, 'Kara');

    expect(created).toBe(true);
    expect(character.locationId).toBe('loc_tavern');
    expect(character.attributes.strength).toBe(5);
    expect(character.maxHealth).toBe(10 + 5 * 2);
    expect(character.maxVitality).toBe(10 + 5);
    expect(character.money).toBe(30);
    expect(character.skills).toHaveLength(6);
    expect(character.skills[0].level).toBe(1 + Math.floor(5 / 3));
  });

  it('is idempotent per player', async () => {
    const { repo, engine } = makeEngine();
    await enterWorld(repo, engine, 'Kara');
    const second = await enterWorld(repo, engine, 'Kara');
    expect(second.created).toBe(false);
    expect(second.events).toHaveLength(0);
  });

  it('emits entry events so the world begins remembering the stranger', async () => {
    const { repo, engine } = makeEngine();
    const { character, events, memories } = await enterWorld(repo, engine, 'Kara');
    expect(events.map((e) => e.type)).toEqual([
      EventType.CHARACTER_CREATED,
      EventType.CHARACTER_ENTERED_WORLD,
    ]);
    expect(memories.length).toBeGreaterThan(0);
    expect(memories[0].text).toContain('Kara');
  });
});

describe('look', () => {
  it('describes the room, the people, and the exits', async () => {
    const { repo, engine } = makeEngine();
    const { character } = await enterWorld(repo, engine, 'Kara');
    const out = await engine.execute(intent('look'), character.id);

    expect(out.ok).toBe(true);
    expect(out.message).toContain('The Resting Bull Tavern');
    expect(out.message).toContain('Bran');
    expect(out.message).toContain('Exits: south');
    expect(out.events[0].type).toBe(EventType.PLAYER_LOOKED);
  });
});

describe('say', () => {
  it('addresses an NPC present in the room and gives them a memory', async () => {
    const { repo, engine } = makeEngine();
    const { character } = await enterWorld(repo, engine, 'Kara');

    const out = await engine.execute(
      intent('say', { target: 'Bran', text: 'I am looking for work.' }),
      character.id,
    );

    expect(out.ok).toBe(true);
    expect(out.message).toContain('Bran');
    expect(out.events[0].type).toBe(EventType.PLAYER_SPOKE);
    expect(out.events[0].target?.id).toBe('npc_bran');
    expect(out.events[0].witnesses.some((w) => w.id === 'npc_mara')).toBe(true);

    await repo.appendEvents(out.events);
    await repo.appendMemories(out.memories);
    const memories = await repo.listMemories('npc_bran', character.id);
    expect(memories.some((m) => m.text.includes('I am looking for work.'))).toBe(true);
  });

  it('rejects speaking to someone who is not here', async () => {
    const { engine } = makeEngine();
    const { character } = await enterWorld(new InMemoryRepository(), engine, 'Kara');
    const out = await engine.execute(
      intent('say', { target: 'Aldric', text: 'Hello, Mayor.' }),
      character.id,
    );
    expect(out.ok).toBe(false);
    expect(out.message).toContain("don't see anyone");
  });

  it('requires actual words', async () => {
    const { engine } = makeEngine();
    const { character } = await enterWorld(new InMemoryRepository(), engine, 'Kara');
    const out = await engine.execute(intent('say'), character.id);
    expect(out.ok).toBe(false);
  });
});

describe('go (movement)', () => {
  it('moves along a valid exit and spends vitality', async () => {
    const { repo, engine } = makeEngine();
    const { character } = await enterWorld(repo, engine, 'Kara');
    const before = character.vitality;

    const out = await engine.execute(intent('go', { target: 'south' }), character.id);

    expect(out.ok).toBe(true);
    expect(out.character?.locationId).toBe('loc_town_square');
    expect(out.character?.vitality).toBe(before - 1);
    expect(out.events[0].type).toBe(EventType.PLAYER_MOVED);
  });

  it('rejects exits that do not exist', async () => {
    const { engine } = makeEngine();
    const { character } = await enterWorld(new InMemoryRepository(), engine, 'Kara');
    const out = await engine.execute(intent('go', { target: 'up' }), character.id);
    expect(out.ok).toBe(false);
    expect(out.message).toContain('Available:');
  });

  it('refuses to move when exhausted', async () => {
    const { repo, engine } = makeEngine();
    const { character } = await enterWorld(repo, engine, 'Kara');
    await repo.saveCharacter({ ...character, vitality: 0 });
    const out = await engine.execute(intent('go', { target: 'south' }), character.id);
    expect(out.ok).toBe(false);
    expect(out.message).toContain('exhausted');
  });
});

describe('status and help', () => {
  it('reports meaningful mechanics without mutating the world', async () => {
    const { repo, engine } = makeEngine();
    const { character } = await enterWorld(repo, engine, 'Kara');
    const out = await engine.execute(intent('status'), character.id);
    expect(out.ok).toBe(true);
    expect(out.message).toContain('Health');
    expect(out.message).toContain('gold 30');
    expect(out.events).toHaveLength(0);
    expect(out.character).toBeNull();
  });

  it('help lists the available actions', async () => {
    const { engine } = makeEngine();
    const { character } = await enterWorld(new InMemoryRepository(), engine, 'Kara');
    const out = await engine.execute(intent('help'), character.id);
    expect(out.ok).toBe(true);
    expect(out.message).toContain('look');
  });
});

describe('unknown actions', () => {
  it('fails closed: the engine never fabricates an outcome', async () => {
    const { engine } = makeEngine();
    const { character } = await enterWorld(new InMemoryRepository(), engine, 'Kara');
    const out = await engine.execute({ action: 'unhandled', target: 'fly' } as never, character.id);
    expect(out.ok).toBe(false);
    expect(out.events).toHaveLength(0);
    expect(out.message).toContain('rules');
  });
});