import { z } from 'zod';
import { resolve as resolvePath, isAbsolute } from 'node:path';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(0).max(65535).default(8080),
  HOST: z.string().default('0.0.0.0'),
  DATABASE_PATH: z.string().default('./data/altrverse.sqlite'),
  DB_SEED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  AI_PROVIDER: z.enum(['mock']).default('mock'),
  AI_API_KEY: z.string().optional(),
  AI_MODEL: z.string().optional(),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace'])
    .default('info'),
  /** Comma-separated allowed origins for the web client (dev). */
  WEB_ORIGIN: z.string().default('http://localhost:5173'),
});

export type ServerConfig = z.infer<typeof envSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const parsed = envSchema.safeParse({
    NODE_ENV: env.NODE_ENV,
    PORT: env.PORT,
    HOST: env.HOST,
    DATABASE_PATH: env.DATABASE_PATH,
    DB_SEED: env.DB_SEED,
    AI_PROVIDER: env.AI_PROVIDER,
    AI_API_KEY: env.AI_API_KEY,
    AI_MODEL: env.AI_MODEL,
    LOG_LEVEL: env.LOG_LEVEL,
    WEB_ORIGIN: env.WEB_ORIGIN,
  });
  if (!parsed.success) {
    throw new Error(`Invalid environment configuration: ${parsed.error.message}`);
  }
  const cfg = parsed.data;
  // Relative paths resolve against the current working directory (repo root).
  if (!isAbsolute(cfg.DATABASE_PATH)) {
    cfg.DATABASE_PATH = resolvePath(process.cwd(), cfg.DATABASE_PATH);
  }
  return cfg;
}