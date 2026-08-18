import { z } from 'zod';

export const INTENT_ACTIONS = ['look', 'go', 'say', 'status', 'help'] as const;
export type IntentAction = (typeof INTENT_ACTIONS)[number];

/**
 * The structured contract between the AI layer and the engine.
 *
 * The AI provider (mock or LLM) turns free text into this shape. The engine
 * is the only component that interprets it further, and it rejects anything
 * that fails `structuredIntentSchema`. The AI may never bypass validation.
 */
export const structuredIntentSchema = z
  .object({
    action: z.enum(INTENT_ACTIONS),
    /** A target: an NPC/player name for social actions, a direction or place for movement. */
    target: z.string().optional(),
    /** Speech payload for `say` (the exact words, quoted out by the interpreter). */
    text: z.string().optional(),
    /** Free form; engine actions may use it (e.g. "approach": "distraction" later). */
    hint: z.string().optional(),
  })
  .strict();
export type StructuredIntent = z.infer<typeof structuredIntentSchema>;

/** Zod schema for client→server free-text payloads. */
export const freeTextCommandSchema = z.object({
  text: z.string().min(1).max(1000),
});
export type FreeTextCommand = z.infer<typeof freeTextCommandSchema>;

/** Zod schema for client→server login payloads. */
export const loginSchema = z.object({
  name: z.string().min(2).max(24).trim(),
});
export type LoginPayload = z.infer<typeof loginSchema>;