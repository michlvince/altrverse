import type { CharacterState, EntityRef, NpcMemory } from '../domain/types.js';
import { newId } from '../domain/ids.js';
import { EventType, type GameEvent } from '../domain/events.js';
import type { Clock } from '../ports/clock.js';
import type { WorldRepository } from '../ports/repository.js';
import type { StructuredIntent } from '../intent/schemas.js';
import type { ActionContext } from '../actions/action.js';
import { ActionRegistry } from '../actions/registry.js';
import { reactToEvents } from '../systems/memoryReactor.js';
import { EventBus } from '../systems/eventBus.js';
import type { EngineExecution } from './execution.js';
import {
  STARTING_MONEY,
  defaultAttributes,
  maxHealthFor,
  maxVitalityFor,
  seedSkills,
} from './rules.js';

export interface EnterWorldResult {
  character: CharacterState;
  created: boolean;
  events: GameEvent[];
  memories: NpcMemory[];
}

/**
 * The deterministic heart of ALTRVERSE.
 *
 * The AI may propose; only this class (and the actions it runs) may change
 * world state, and only through the injected WorldRepository. Hand the engine a
 * zod-validated StructuredIntent and it returns an EngineExecution — pure
 * data the service layer persists and narrates.
 */
export class GameEngine {
  private readonly repo: WorldRepository;
  private readonly clock: Clock;
  readonly registry: ActionRegistry;
  /**
   * Event dispatch for future reactors (reputation, rumors, investigations).
   * NPC memory is applied immediately via `reactToEvents`; larger systems will
   * subscribe here in later milestones.
   */
  readonly bus: EventBus;

  constructor(registry: ActionRegistry, repo: WorldRepository, clock: Clock) {
    this.registry = registry;
    this.repo = repo;
    this.clock = clock;
    this.bus = new EventBus();
  }

  async execute(intent: StructuredIntent, characterId: string): Promise<EngineExecution> {
    const character = await this.repo.getCharacter(characterId);
    if (!character) {
      return empty('Your character could not be found in this world.');
    }
    const location = await this.repo.getLocation(character.locationId);
    if (!location) {
      return empty('You stand nowhere at all, and that is a problem.');
    }

    const [npcsHere, charactersHere, worldTime] = await Promise.all([
      this.repo.listNpcsAt(character.locationId),
      this.repo.listCharactersAt(character.locationId),
      this.repo.getWorldTime(),
    ]);

    const action = this.registry.get(intent.action);
    if (!action) {
      return empty(
        'You have no idea how to do that yet. The world runs on understandable rules; ' +
          'perhaps "help" will show what you can attempt.',
        intent,
      );
    }

    const ctx = this.buildContext(character, location, npcsHere, charactersHere, worldTime);
    const execution = action.execute(ctx, intent);

    return {
      ok: execution.ok,
      message: execution.message,
      intent,
      character: execution.character ?? null,
      events: execution.events,
      memories: [...execution.memories, ...reactToEvents(execution.events, ctx)],
      roomVisible: execution.roomVisible,
      facts: execution.facts,
    };
  }

  /**
   * Create a first character for a player (or load their existing one) and
   * place them in the world's starting location. The world remembers the
   * arrival through the same reaction pipeline as any other event.
   */
  async enterWorld(playerId: string, playerName: string): Promise<EnterWorldResult> {
    const existing = await this.repo.getCharacterByPlayerId(playerId);
    if (existing) {
      return { character: existing, created: false, events: [], memories: [] };
    }

    const meta = await this.repo.getWorldMeta();
    if (!meta) throw new Error('World metadata is missing; the seed must provide it.');

    const attributes = defaultAttributes();
    const health = maxHealthFor(attributes.endurance);
    const vitality = maxVitalityFor(attributes.endurance);

    const character = await this.repo.createCharacter({
      playerId,
      name: playerName,
      locationId: meta.startingLocationId,
      money: STARTING_MONEY,
      attributes,
      skills: seedSkills(attributes),
      traits: [],
      health,
      maxHealth: health,
      vitality,
      maxVitality: vitality,
    });

    const location = await this.repo.getLocation(character.locationId);
    const [npcsHere, charactersHere, worldTime] = await Promise.all([
      this.repo.listNpcsAt(character.locationId),
      this.repo.listCharactersAt(character.locationId),
      this.repo.getWorldTime(),
    ]);
    const ctx = location
      ? this.buildContext(character, location, npcsHere, charactersHere, worldTime)
      : null;

    const makeEntry = (type: string) =>
      ctx
        ? ctx.event(type, { data: { name: character.name } })
        : {
            id: newId('evt'),
            type,
            worldTime,
            at: this.clock.now().toISOString(),
            actor: { kind: 'character', id: character.id, name: character.name },
            target: null,
            locationId: character.locationId,
            witnesses: [],
            data: { name: character.name },
          };

    const createdEvent = makeEntry(EventType.CHARACTER_CREATED);
    const enteredEvent = makeEntry(EventType.CHARACTER_ENTERED_WORLD);
    const memories = ctx ? reactToEvents([enteredEvent], ctx) : [];

    return { character, created: true, events: [createdEvent, enteredEvent], memories };
  }

  private buildContext(
    character: CharacterState,
    location: NonNullable<Awaited<ReturnType<WorldRepository['getLocation']>>>,
    npcsHere: Awaited<ReturnType<WorldRepository['listNpcsAt']>>,
    charactersHere: Awaited<ReturnType<WorldRepository['listCharactersAt']>>,
    worldTime: number,
  ): ActionContext {
    const actorRef: EntityRef = { kind: 'character', id: character.id, name: character.name };
    const presentOthers: EntityRef[] = [
      ...npcsHere.map((n): EntityRef => ({ kind: 'npc', id: n.id, name: n.name })),
      ...charactersHere
        .filter((c) => c.id !== character.id)
        .map((c): EntityRef => ({ kind: 'character', id: c.id, name: c.name })),
    ];

    const now = () => this.clock.now();
    const event = (
      type: string,
      init?: { target?: EntityRef; data?: Record<string, unknown> },
    ): GameEvent => ({
      id: newId('evt'),
      type,
      worldTime,
      at: now().toISOString(),
      actor: actorRef,
      target: init?.target ?? null,
      locationId: character.locationId,
      witnesses: [...presentOthers],
      data: init?.data ?? {},
    });

    return {
      repo: this.repo,
      character,
      location,
      npcsHere,
      charactersHere,
      worldTime,
      now,
      event,
      addWitness: (ev, ref) => {
        if (!ev.witnesses.some((w) => w.id === ref.id)) ev.witnesses.push(ref);
      },
    };
  }
}

function empty(message: string, intent?: StructuredIntent): EngineExecution {
  return {
    ok: false,
    message,
    intent: intent ?? { action: 'help' },
    character: null,
    events: [],
    memories: [],
    roomVisible: false,
    facts: {},
  };
}