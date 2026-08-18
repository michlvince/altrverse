import type { Clock, GameEngine, WorldRepository, AIProvider } from '@altrverse/engine';
import type { ServerConfig } from './config.js';
import type { Db } from './db/client.js';

export interface AppContext {
  config: ServerConfig;
  db: Db;
  engine: GameEngine;
  repo: WorldRepository;
  ai: AIProvider;
  clock: Clock;
}

export const defaultClock: Clock = { now: () => new Date() };