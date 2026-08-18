import { describe, expect, it, beforeEach } from 'vitest';
import {
  ActionRegistry,
  GameEngine,
  InMemoryRepository,
  type Clock,
} from '@altrverse/engine';
import { MockAIProvider } from '../src/ai/mockProvider.js';
import { GameService } from '../src/services/gameService.js';

const clock: Clock = { now: () => new Date('2026-08-18T12:00:00.000Z') };

function makeContext() {
  const repo = new InMemoryRepository();
  const engine = new GameEngine(new ActionRegistry(), repo, clock);
  const service = new GameService(engine, repo, new MockAIProvider());
  return { repo, engine, service };
}

async function loginKara(service: GameService) {
  return service.login('player_kara', 'Kara');
}

describe('GameService — the vertical slice', () => {
  let ctx: ReturnType<typeof makeContext>;
  beforeEach(() => {
    ctx = makeContext();
  });

  it('logs a player into the starting room with narrative', async () => {
    const { service } = ctx;
    const result = await loginKara(service);
    expect(result.created).toBe(true);
    expect(result.narration).toContain('Kara');
    const character = await service.getCharacter(result.characterId);
    expect(character?.locationId).toBe('loc_tavern');
  });

  it('returns the same character on a second login (persistence)', async () => {
    const { service } = ctx;
    const first = await loginKara(service);
    const second = await loginKara(service);
    expect(second.created).toBe(false);
    expect(second.characterId).toBe(first.characterId);
  });

  it('look resolves through mock AI, engine, and expected narrative', async () => {
    const { service } = ctx;
    const { characterId } = await loginKara(service);
    const res = await service.act(characterId, 'look');
    expect(res.ok).toBe(true);
    expect(res.message).toContain('The Resting Bull Tavern');
    expect(res.events[0].type).toBe('PLAYER_LOOKED');
    expect(res.narrative).toContain('The Resting Bull Tavern');
  });

  it('speaking to an NPC leaves the world remembering', async () => {
    const { service, repo } = ctx;
    const { characterId } = await loginKara(service);
    const res = await service.act(characterId, 'tell the innkeeper I am looking for work');
    expect(res.ok).toBe(true);
    expect(res.roomVisible).toBe(true);
    expect(res.events[0].type).toBe('PLAYER_SPOKE');
    const memories = await repo.listMemories('npc_bran', characterId);
    expect(memories.some((m) => m.text.includes('looking for work'))).toBe(true);
  });

  it('moves the player and advances world time', async () => {
    const { service, repo } = ctx;
    const { characterId } = await loginKara(service);
    const res = await service.act(characterId, 'go south');
    expect(res.ok).toBe(true);
    expect(res.newLocationId).toBe('loc_town_square');
    const character = await service.getCharacter(characterId);
    expect(character?.locationId).toBe('loc_town_square');
    expect(await repo.getWorldTime()).toBe(2); // 1 entry + 1 action commit
  });

  it('rejects a move that the world does not allow', async () => {
    const { service } = ctx;
    const { characterId } = await loginKara(service);
    const res = await service.act(characterId, 'go up');
    expect(res.ok).toBe(false);
    expect(res.message).toContain('Available:');
    expect(res.roomVisible).toBe(false);
  });

  it('rejects phrases the interpreter cannot classify', async () => {
    const { service } = ctx;
    const { characterId } = await loginKara(service);
    const res = await service.act(characterId, 'xyzzy gravax');
    expect(res.ok).toBe(false);
  });
});