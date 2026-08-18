import type { CharacterState, NpcState } from '../domain/types.js';
import type { LocationDetail } from '../world/stateModel.js';
import type { EngineExecution } from '../engine/execution.js';
import type { StructuredIntent } from '../intent/schemas.js';

/**
 * The AI service layer contract.
 *
 * The AI may propose/simplify/describe — it may NEVER mutate game state.
 * Every intent it produces must satisfy `structuredIntentSchema` (zod), and
 * only the game engine may execute it. Implementations live in the server
 * package (mock provider today; an LLM-compatible provider next).
 */
export interface AIProvider {
  /**
   * Turn free text into a structured, engine-validated action intent.
   * Returns null when the provider cannot classify the input.
   */
  interpretAction(input: string, context: InterpretContext): Promise<{ intent: StructuredIntent } | null>;

  /** Flavor text describing what already happened (facts only; never invent state). */
  generateNarration(outcome: EngineExecution): Promise<string>;

  /** An NPC's spoken reply to a character. */
  generateDialogue(request: DialogueRequest): Promise<string>;

  /** Condense an NPC's memories for display/decay decisions. */
  summarizeMemory(request: MemorySummarizeRequest): Promise<string>;
}

export interface InterpretContext {
  character: CharacterState;
  location: LocationDetail;
  npcsHere: NpcState[];
  /** Names the actor can reference this turn. */
  knownNpcNames: string[];
  /** Distances/other locations reachable now. */
  exits: LocationDetail['exits'];
}

export interface DialogueRequest {
  npc: NpcState;
  speaker: CharacterState;
  /** Reason the dialogue was triggered (e.g. a spoken event). */
  trigger: string;
}

export interface MemorySummarizeRequest {
  npcId: string;
  characterId: string;
  memories: { category: string; text: string; importance: number }[];
}