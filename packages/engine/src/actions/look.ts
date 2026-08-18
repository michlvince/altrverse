import { EventType } from '../domain/events.js';
import type { ActionExecution, ActionContext, GameAction } from './action.js';

export const lookAction: GameAction = {
  name: 'look',
  execute(ctx: ActionContext): ActionExecution {
    const { location, character } = ctx;

    const npcs = ctx.npcsHere.map((n) => n.name + (n.title ? ` (${n.title})` : ''));
    const players = ctx.charactersHere
      .filter((c) => c.id !== character.id)
      .map((c) => c.name);
    const people = [...players, ...npcs];

    const exits = location.exits
      .map((e) => `${e.direction} → ${e.toName}`)
      .join(', ');

    const hint =
      character.attributes.perception >= 12 && location.perceptionHint
        ? ` ${location.perceptionHint}`
        : '';

    const event = ctx.event(EventType.PLAYER_LOOKED, {
      data: { exits: location.exits.map((e) => e.direction) },
    });

    const message =
      `${location.name}: ${location.description}` +
      (people.length ? `\nHere: ${people.join(', ')}.` : '\nThe room is empty but for you.') +
      (exits ? `\nExits: ${exits}.` : '') +
      hint;

    return {
      ok: true,
      message,
      events: [event],
      memories: [],
      roomVisible: false,
      facts: {
        action: 'look',
        npcsPresent: ctx.npcsHere.map((n) => n.name),
        playersPresent: players,
        exits: location.exits.map((e) => ({ dir: e.direction, to: e.toName })),
      },
    };
  },
};