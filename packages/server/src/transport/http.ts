import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { ServerConfig } from '../config.js';

const WEB_DIST = resolve(import.meta.dirname, '../../../web/dist');

/** Build the Fastify HTTP app: health, CORS, and (in production) the static web client. */
export function buildHttpApp(config: ServerConfig): FastifyInstance {
  const app = Fastify({ logger: { level: config.LOG_LEVEL } });

  app.register(cors, {
    origin: config.WEB_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean),
    methods: ['GET', 'POST'],
  });

  app.get('/health', async () => ({ status: 'ok', world: 'ALTRVERSE', ai: config.AI_PROVIDER }));

  if (existsSync(WEB_DIST)) {
    app.register(fastifyStatic, { root: WEB_DIST });
    app.get('/', async (_req, reply) => {
      return reply.sendFile('index.html');
    });
  }

  return app;
}