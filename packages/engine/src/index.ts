// Public API of the deterministic engine package.

// domain
export * from './domain/types.js';
export * from './domain/events.js';
export { newId } from './domain/ids.js';

// intents
export {
  INTENT_ACTIONS,
  structuredIntentSchema,
  freeTextCommandSchema,
  loginSchema,
} from './intent/schemas.js';
export type {
  IntentAction,
  StructuredIntent,
  FreeTextCommand,
  LoginPayload,
} from './intent/schemas.js';

// world model
export * from './world/stateModel.js';

// rules
export * from './engine/rules.js';
export { GameEngine } from './engine/gameEngine.js';
export type { EngineExecution } from './engine/execution.js';
export type { EnterWorldResult } from './engine/gameEngine.js';

// actions
export * from './actions/action.js';
export { ActionRegistry } from './actions/registry.js';
export { findNpcByName, findCharacterByName } from './actions/targeting.js';

// systems
export { EventBus } from './systems/eventBus.js';

// ports
export * from './ports/repository.js';
export * from './ports/aiProvider.js';
export type { Clock } from './ports/clock.js';

// persistence (in-memory, for tests/simulation/dev)
export { InMemoryRepository } from './persist/inMemoryRepository.js';

// content
export { worldOne, WORLD_ONE_ID } from './content/worldOne.js';
export type { WorldSeed, LocationSeed, ExitSeed, NpcSeed } from './content/worldOne.js';