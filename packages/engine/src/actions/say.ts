import { EventType } from '../domain/events.js';
import type { EntityRef } from '../domain/types.js';
import type { ActionExecution, ActionContext, GameAction } from './action.js';
import { findCharacterByName, findNpcByName } from './targeting.js';

export const sayAction: GameAction = {
  name: 'say',
  execute(ctx: ActionContext, intent): ActionExecution {
    const text = intent.text?.trim();
    if (!text) {
      return failure(ctx, 'You open your mouth, but nothing comes out. Say what?');
    }

    let addressedTo: EntityRef | undefined;
    if (intent.target) {
      const npc = findNpcByName(ctx.npcsHere, intent.target);
      if (npc) {
        addressedTo = { kind: 'npc', id: npc.id, name: npc.name };
      } else {
        const player = findCharacterByName(
          ctx.charactersHere.filter((c) => c.id !== ctx.character.id),
          intent.target,
        );
        if (player) {
          addressedTo = { kind: 'character', id: player.id, name: player.name };
        } else {
          return failure(ctx, `You don't see anyone here called "${intent.target}".`);
        }
      }
    }

    const event = ctx.event(EventType.PLAYER_SPOKE, {
      target: addressedTo,
      data: { text, addressedTo: addressedTo?.name ?? null },
    });

    const whom = addressedTo ? ` to ${addressedTo.name}` : '';
    return {
      ok: true,
      message: `You say${whom}, “${text}”.`,
      events: [event],
      memories: [],
      roomVisible: true,
      facts: {
        action: 'say',
        spoken: text,
        addressedTo: addressedTo?.name ?? null,
      },
    };
  },
};

function failure(ctx: ActionContext, reason: string): ActionExecution {
  return { ok: false, message: reason, events: [], memories: [], roomVisible: false, facts: {} };
}