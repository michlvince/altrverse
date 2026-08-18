import type { GameAction } from './action.js';
import { helpAction } from './help.js';
import { lookAction } from './look.js';
import { moveAction } from './move.js';
import { sayAction } from './say.js';
import { statusAction } from './status.js';

/** Registry of engine-validated actions. Add new gameplay actions here. */
export class ActionRegistry {
  private actions = new Map<string, GameAction>();

  constructor() {
    for (const action of [lookAction, sayAction, moveAction, statusAction, helpAction]) {
      this.register(action);
    }
  }

  register(action: GameAction): void {
    this.actions.set(action.name, action);
  }

  get(name: string): GameAction | undefined {
    return this.actions.get(name);
  }

  names(): string[] {
    return [...this.actions.keys()];
  }
}