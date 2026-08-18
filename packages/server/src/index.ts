import { ActionRegistry, GameEngine } from '@altrverse/engine';
import { loadConfig, type ServerConfig } from './config.js';
import { openDb, closeDb, type Db } from './db/client.js';
import { seedWorldIfEmpty } from './db/seeds.js';
import { DrizzleWorldRepository } from './db/repository.js';
import { resolveProvider } from './ai/provider.js';
import { GameService } from './services/gameService.js';
import { PresenceService } from './services/presence.js';
import { WorldView } from './services/worldView.js';
import { buildHttpApp } from './transport/http.js';
import { attachSocket } from './transport/socket.js';
import { defaultClock } from './context.js';
import type { AddressInfo } from 'node:net';

export interface BootResult {
  config: ServerConfig;
  db: Db;
  /** Full base URL the game is listening on. */
  url: string;
  port: number;
  close: () => Promise<void>;
}

/** Wire the whole server together. Deterministic and provider-agnostic. */
export async function boot(config: ServerConfig = loadConfig()): Promise<BootResult> {
  const db = openDb(config.DATABASE_PATH);
  if (config.DB_SEED) {
    await seedWorldIfEmpty(db);
  }

  const repo = new DrizzleWorldRepository(db);
  const clock = defaultClock;
  const engine = new GameEngine(new ActionRegistry(), repo, clock);
  const ai = resolveProvider(config);
  const service = new GameService(engine, repo, ai);
  const presence = new PresenceService();
  const view = new WorldView(repo, presence);

  const app = buildHttpApp(config);
  const io = attachSocket(app.server, { service, presence, view, logger: app.log });

  await app.listen({ port: config.PORT, host: config.HOST });
  const address = app.server.address() as AddressInfo;
  const url = `http://${config.HOST}:${address.port}`;
  app.log.info(`ALTRVERSE listening on ${url}`);
  app.log.info(`AI provider: ${config.AI_PROVIDER}`);

  return {
    config,
    db,
    url,
    port: address.port,
    close: async () => {
      io.close();
      await app.close();
      closeDb(db);
    },
  };
}