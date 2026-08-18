# ALTRVERSE — Deployment

Goal: run the MVP on **free tier / near-zero-cost infrastructure** without coupling the project
to any specific provider. This document describes the *shape* of deployment and the escape
hatches; it does not hardcode any vendor.

---

## 1. Deployment Model

ALTRVERSE is three independently deployable pieces:

| Piece        | What it is                                     | How it runs                       |
| ------------ | ---------------------------------------------- | --------------------------------- |
| **Web client** | Static files from `@altrverse/web` (`npm run build`) | Any static host / CDN            |
| **Game server** | Plain Node process (`@altrverse/server`)       | Container or traditional runtime  |
| **Database**  | SQLite locally, PostgreSQL-compatible later     | First: file on server disk        |

The web client talks to the game server at `VITE_PUBLIC_GAME_URL` (a WebSocket endpoint). The two
are decoupled: you can serve the UI from any static host and run the game server anywhere that
runs Node.

---

## 2. Current (Milestone 1) Run Shape

- **One Node process** on a small virtual machine or container.
- Serves the built web app itself (Fastify static) OR you run the web client separately —
  either works.
- **Database:** a SQLite file owned by the server process (local disk, backup via file copy).
- No Redis, no queues, no Kubernetes, no serverless functions.

This is intentionally boring and cheap.

---

## 3. Free-Tier Path (when the town needs one process + shared DB)

1. **Web client** → static hosting with any provider (the standard build artifact).
2. **Game server** → a single container/process on any free-node runtime; Frontend stays separate.
3. **Database** → migrate to a free-tier PostgreSQL-compatible hosted database.

Provider-agnostic checks that protect this path:

- The server reads everything from environment variables (see `DEVELOPMENT.md`).
- The engine never imports a database library; only the server's `db/` layer does.
- SQLite and PostgreSQL are both reachable through Drizzle by changing the driver + a dialect
  migration of the thin `db/schema.ts`.
- No vendor SDKs, no vendor-specific features, no managed WebSocket dependencies.

---

## 4. The PostgreSQL Migration (documented, not yet built)

When the SQLite file is no longer enough:

1. Create a free-tier PostgreSQL-compatible database; set `DATABASE_URL`.
2. Convert `packages/server/src/db/schema.ts` from the SQLite dialect to the Postgres dialect
   (a Drizzle-supported, mostly mechanical change; types stay).
3. Point the repository at the new driver. The engine, actions, services, and tests are unchanged.
4. Keep both as **feature-parallel** storage adapters if you need local dev parity.

---

## 5. Configuration Surface

| Variable            | Purpose                                        | Default        |
| ------------------- | ---------------------------------------------- | -------------- |
| `PORT`              | Game server port                               | `8080`         |
| `DATABASE_PATH`     | SQLite file location                           | `./data/altrverse.sqlite` |
| `DB_SEED`           | Seed world data on first boot                  | `true`         |
| `AI_PROVIDER`       | `mock` (dev) or `openai` (later)              | `mock`         |
| `AI_API_KEY`        | Provider key (only when a live provider is used)| —             |
| `AI_MODEL`          | Provider model id (optional)                    | —             |
| `LOG_LEVEL`         | pino log level                                  | `info`         |
| `VITE_PUBLIC_GAME_URL` | WebSocket URL the web client connects to     | `ws://localhost:8080` |

`VITE_PUBLIC_GAME_URL` is baked into the web build at build time.

---

## 6. Backups & Operations (milestone 1)

- Backup = copy or snapshot the SQLite file + its `-wal`/`-shm` companions while idle or after a
  clean stop.
- Migrations run automatically on boot; no manual steps.
- Logs are structured (pino) and JSON so any log aggregator can ingest them later.

---

## 7. Anti-Patterns (Do Not)

- Do not design around serverless functions for the game loop (stateful WebSockets + simulation
  need a persistent process).
- Do not require paid infrastructure on day one “just in case.”
- Do not hardcode any provider's URLs, regions, or SDKs into the domain.
- Do not couple the web client to the game server's host (keep `VITE_PUBLIC_GAME_URL` an env var).