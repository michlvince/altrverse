import { EventType } from '../domain/events.js';
import { MOVE_VITALITY_COST } from '../engine/rules.js';
import type { ActionExecution, ActionContext, GameAction } from './action.js';

export const moveAction: GameAction = {
  name: 'go',
  execute(ctx: ActionContext, intent): ActionExecution {
    const target = intent.target?.trim();
    if (!target) {
      return failure(ctx, 'Go where?');
    }

    const exit = resolveExit(ctx, target);
    if (!exit) {
      const known = ctx.location.exits.map((e) => `${e.direction} (${e.toName})`).join(', ');
      return failure(
        ctx,
        known
          ? `You can't go "${target}" from here. Available: ${known}.`
          : `You can't go "${target}" from here — there is nowhere to go.`,
      );
    }

    if (ctx.character.vitality < MOVE_VITALITY_COST) {
      return failure(
        ctx,
        'You are too exhausted to move another step. You must rest before travelling.',
      );
    }

    const fromName = ctx.location.name;
    const character = {
      ...ctx.character,
      locationId: exit.toLocationId,
      vitality: ctx.character.vitality - MOVE_VITALITY_COST,
    };

    const event = ctx.event(EventType.PLAYER_MOVED, {
      data: { from: fromName, to: exit.toName, direction: exit.direction },
    });

    return {
      ok: true,
      message: `You head ${exit.direction} and arrive at ${exit.toName}.`,
      character,
      events: [event],
      memories: [],
      roomVisible: true,
      facts: {
        action: 'go',
        from: fromName,
        to: exit.toName,
        direction: exit.direction,
      },
    };
  },
};

function resolveExit(ctx: ActionContext, target: string) {
  const q = target.toLowerCase().trim();
  const byDirection = ctx.location.exits.find((e) => {
    const dir = e.direction.toLowerCase();
    return dir === q || dir.startsWith(q) || q.includes(dir);
  });
  if (byDirection) return byDirection;
  const byName = ctx.location.exits.find(
    (e) => e.toName.toLowerCase() === q || e.toName.toLowerCase().includes(q),
  );
  return byName ?? null;
}

function failure(ctx: ActionContext, reason: string): ActionExecution {
  return { ok: false, message: reason, events: [], memories: [], roomVisible: false, facts: {} };
}