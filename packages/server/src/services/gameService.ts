import {
  type AIProvider,
  type EngineExecution,
  type GameEngine,
  type WorldRepository,
  freeTextCommandSchema,
  structuredIntentSchema,
} from '@altrverse/engine';
import type { EventSummary } from '../transport/dto.js';

export interface LoginResult {
  characterId: string;
  playerId: string;
  name: string;
  created: boolean;
  narration: string;
}

export interface ActionResult {
  ok: boolean;
  message: string;
  narrative: string;
  /** New location when the character moved, else null. */
  newLocationId: string | null;
  roomVisible: boolean;
  characterId: string;
  events: EventSummary[];
}

/**
 * Orchestrates the authoritative game flow for the transport layer:
 *
 *   free text → AI interpretation (zod) → engine execution → persistence →
 *   AI narration. The engine remains the only component that mutates state.
 */
export class GameService {
  constructor(
    private readonly engine: GameEngine,
    private readonly repo: WorldRepository,
    private readonly ai: AIProvider,
  ) {}

  /** Create or load the character for a player and return the entry narrative. */
  async login(playerId: string, name: string): Promise<LoginResult> {
    const result = await this.engine.enterWorld(playerId, name);
    await this.repo.appendEvents(result.events);
    await this.repo.appendMemories(result.memories);

    const location = await this.repo.getLocation(result.character.locationId);
    const narration = result.created
      ? `A door opens in the world's memory. ${result.character.name} steps into ${location?.name ?? 'the town'} — unknown, unmarked, and alive to every choice.`
      : `The town remembers ${result.character.name}. Welcome back.`;

    return {
      characterId: result.character.id,
      playerId,
      name: result.character.name,
      created: result.created,
      narration,
    };
  }

  /** Interpret, validate, execute, persist, and narrate a free-text action. */
  async act(characterId: string, text: string): Promise<ActionResult> {
    const { text: clean } = freeTextCommandSchema.parse({ text });

    const character = await this.repo.getCharacter(characterId);
    if (!character) {
      return this.rejected('Your character could not be found.', characterId, []);
    }

    const location = await this.repo.getLocation(character.locationId);
    const npcsHere = await this.repo.listNpcsAt(character.locationId);
    const interpretation = await this.ai.interpretAction(clean, {
      character,
      location,
      npcsHere,
      knownNpcNames: npcsHere.map((n) => n.name),
      exits: location?.exits ?? [],
    });

    if (!interpretation) {
      return this.rejected(
        'That is beyond what this world understands yet. Try "look", "go north", "say hello", or "help".',
        characterId,
        [],
      );
    }

    const intent = structuredIntentSchema.parse(interpretation.intent);
    const outcome = await this.engine.execute(intent, characterId);

    await this.persist(outcome);
    const narrative = await this.ai.generateNarration(outcome);

    return {
      ok: outcome.ok,
      message: outcome.message,
      narrative,
      newLocationId: outcome.character?.locationId ?? null,
      roomVisible: outcome.roomVisible,
      characterId,
      events: toEventSummaries(outcome.events),
    };
  }

  /** Read the current authoritative character state (for views). */
  async getCharacter(characterId: string) {
    return this.repo.getCharacter(characterId);
  }

  private async persist(outcome: EngineExecution): Promise<void> {
    await this.repo.appendEvents(outcome.events);
    await this.repo.appendMemories(outcome.memories);
    if (outcome.character) {
      await this.repo.saveCharacter(outcome.character);
    }
    await this.repo.advanceWorldTime();
  }

  private rejected(message: string, characterId: string, events: EventSummary[]): ActionResult {
    return {
      ok: false,
      message,
      narrative: message,
      newLocationId: null,
      roomVisible: false,
      characterId,
      events,
    };
  }
}

function toEventSummaries(events: EngineExecution['events']): EventSummary[] {
  return events.map((e) => ({
    type: e.type,
    at: e.at,
    actor: e.actor ? { name: e.actor.name ?? e.actor.id } : null,
    target: e.target ? { name: e.target.name ?? e.target.id } : null,
    data: e.data,
  }));
}