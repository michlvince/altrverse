# ALTRVERSE — Development Guide

How to run, test, and extend this repository.

---

## 1. Prerequisites

- Node.js >= 20 (verified against Node 22)
- npm >= 10

## 2. Setup

```bash
cd altrverse
npm install          # installs all workspaces
npm run db:migrate   # creates the SQLite schema (auto-runs with --apply)
npm run build        # builds engine → server → web
```

No environment variables are needed for local development. Defaults are sane (see `DEPLOYMENT.md`).

## 3. Running

### Game server (Node + Fastify + Socket.IO)

```bash
npm run dev          # tsx watch @altrverse/server
```

Starts on `http://localhost:8080` (override with `PORT`). First boot seeds the world
(`DB_SEED=true`).

### Web client (Vite)

```bash
npm run dev:web      # http://localhost:5173, proxies game server
```

Open the printed URL. Enter a character name; you spawn in the tavern.

## 4. Verification

```bash
npm run typecheck    # strict TS across all three packages
npm run test         # engine + server tests (vitest)
```

The integration test boots the real server (in-process, in-memory or temp SQLite), connects a
socket.io client, writes through login → room snapshot → free-text action → engine → event →
narration, and asserts each hop.

## 5. Project Layout

```
packages/engine  pure domain (no I/O): types, intents, actions, events, ports, in-memory repo
packages/server  Fastify, Socket.IO, Drizzle/SQLite, seeds, AI providers, presence, GameService
packages/web     Vite + React terminal client
docs             plan, architecture, deployment, this guide
```

## 6. How an Action is Added

1. Add a zod intent shape + literal to `intent/schemas.ts` in the engine.
2. Implement `GameAction` under `engine/actions/` (validate + execute; mutate only via the
   repository port).
3. Register it in the registry (`engine/actions/registry.ts`).
4. If the mock interpreter should recognize it, add a rule in `mockProvider.ts`.
5. Add happy-path + rejection tests in `server/test/`.
6. Wire any new event types into `domain/events.ts` and `db/schema.ts` if they need persistence.

## 7. AI Provider

`AI_PROVIDER=mock` is the default and requires nothing. The interface lives in the engine
(`ports/aiProvider.ts`); server implementations live in `packages/server/src/ai/`. To add a live
provider: implement the interface, add it to `resolveProvider`, switch via env. The engine and
game rules are untouched. All provider output passes zod validation before execution.

## 8. Conventions

- Strict TypeScript everywhere; run typecheck before pushing.
- Engine code has **zero** I/O imports (no db, no http, no fs). It imports only zod and `shared`
  helpers inside the engine.
- All DB access goes through `WorldRepository`; the server’s `db/` layer is the only place with
  SQL/Drizzle.
- Events are append-only. React to them with listeners, never mutate them.
- Never let the AI produce state; it interprets, narrates, and chats.
- Prefix Socket.IO events: client→server `game:*`, server→client `world:*` / `room:*` / `game:*`.
- Tests use the in-memory repository unless they specifically exercise persistence.