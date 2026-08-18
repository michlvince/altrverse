import { ATTRIBUTES, type CharacterState } from '../domain/types.js';
import { attributeLabel, carryingCapacityFor } from '../engine/rules.js';
import type { ActionExecution, ActionContext, GameAction } from './action.js';

export const statusAction: GameAction = {
  name: 'status',
  execute(ctx: ActionContext): ActionExecution {
    const c = ctx.character;
    const attrs = ATTRIBUTES.map((a) => `${attributeLabel(a)} ${c.attributes[a]}`).join(' · ');
    const skills = c.skills.map((s) => `${s.name} ${s.level}`).join(' · ');
    const traits = c.traits.length ? ` Traits: ${c.traits.join(', ')}.` : '';

    const message =
      `${c.name} — Health ${c.health}/${c.maxHealth}, Vitality ${c.vitality}/${c.maxVitality}, ` +
      `gold ${c.money}. Carry capacity ${carryingCapacityFor(c.attributes.strength)}.\n` +
      `Attributes: ${attrs}.\nSkills: ${skills}.${traits}\nLocation: ${ctx.location.name}.`;

    return {
      ok: true,
      message,
      events: [],
      memories: [],
      roomVisible: false,
      facts: {
        action: 'status',
        health: `${c.health}/${c.maxHealth}`,
        vitality: `${c.vitality}/${c.maxVitality}`,
        money: c.money,
      },
    };
  },
};

/** Convenience for the server when announcing a fresh character. */
export function describeCharacter(c: CharacterState): string {
  const attrs = ATTRIBUTES.map((a) => `${attributeLabel(a)} ${c.attributes[a]}`).join(' · ');
  return `${c.name} arrives in town. Health ${c.health}/${c.maxHealth}, vitality ${c.vitality}/${c.maxVitality}, ` +
    `gold ${c.money}. Attributes: ${attrs}.`;
}