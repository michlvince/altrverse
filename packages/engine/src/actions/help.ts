import { INTENT_ACTIONS } from '../intent/schemas.js';
import type { ActionExecution, ActionContext, GameAction } from './action.js';

const HELP = `ALTRVERSE — World One
You arrive in a living town. Anything you attempt may be possible; the world decides what happens.

Try typing natural instructions, for example:
  look
  go north         (or: go to the marketplace, move west)
  say hello
  tell the innkeeper you are looking for work
  status           (your body, purse, and skills)
  help

Actions you can use: ${INTENT_ACTIONS.join(', ')}.
`;

export const helpAction: GameAction = {
  name: 'help',
  execute(_ctx: ActionContext): ActionExecution {
    return {
      ok: true,
      message: HELP,
      events: [],
      memories: [],
      roomVisible: false,
      facts: { action: 'help' },
    };
  },
};