# ALTRVERSE — Architecture

This document is the technical reference for how ALTRVERSE is structured. It is meant to be kept
up to date as the system evolves.

---

## 1. Layers and Dependency Rule

Dependency direction (never the other way):

```text
@altrverse/web  →  @altrverse/engine (types only)
@altrverse/server  →  @altrverse/engine

@altrverse/engine  →  (nothing external that performs I/O)
```

- **`@altrverse/engine`** is pure TypeScript. It contains the domain types, the zod intent
  schemas, the action registry and handlers, the event bus, the world-state model, and the *ports*
  (interfaces) for persistence, AI, and time.
- **`@altrverse/server`** is the only package with a database, a network server, or AI clients.
  It implements the engine's ports (Drizzle repository, mock/LLM AI providers) and orchestrates
  requests through `GameService`.
- **`@altrverse/web`** renders engine types and talks to the server over Socket.IO. It contains no
  rules.

---

## 2. The Engine (`@altrverse/engine`)

```text
src/
  domain/types.ts        Core identifiers and value types
  domain/events.ts       Typed event model + event factory
  intent/schemas.ts      zod schemas for structured action intent
  world/stateModel.ts    In-memory snapshot types (world, locations, actors, npcs, characters)
  ports/repository.ts    WorldRepository — everything the engine may read/write
  ports/aiProvider.ts    AIProvider contract (implemented by server/AI)
  ports/clock.ts         Time source (injected; deterministic in tests)
  engine/gameEngine.ts   execute(intent, ctx) → Outcome + events; the ONLY mutator
  actions/*.ts           GameAction implementations and the registry
  systems/eventBus.ts    Synchronous dispatch of events to listeners
  systems/*.ts           Deterministic reactors (memory, witness, ...)
  persist/inMemoryRepository.ts  In-memory WorldRepository for tests/simulation
```

### The action contract

```text
Intent (zod-validated, read-only)
   → Context (actor, location, world, repository)
   → Action.validate(ctx) → ValidationResult
   → Action.execute(ctx)  → ActionResult  (contains events; no I/O beyond repository calls)
   → repository.apply(outcome, events)  (atomic in the real implementation)
   → GameEngine returns outcome + emitted events to the caller
```

An action may only mutate world state through the `WorldRepository` interface and only after its
own `validate` step has passed. This is the line the AI can never cross.

---

## 3. The Server (`@altrverse/server`)

```text
src/
  index.ts              bootstrap: config → db → seed → engine → transport → listen
  config.ts             typed environment (zod); PROVIDER_AGNOSTIC defaults
  db/schema.ts          Drizzle tables (thin, dialect-adjacent)
  db/client.ts          better-sqlite3 + drizzle instance; runMigrations()
  db/migrate.ts / drizzle.config.ts   drizzle-kit integration
  db/seeds.ts           world, districts, locations, exits, NPCs, item catalog
  db/repository.ts      DrizzleWorldRepository (implements engine WorldRepository)
  ai/provider.ts        resolveProvider(config): AIProvider
  ai/mockProvider.ts    deterministic pattern interpreter + templated narrator/dialogue
  services/gameService.ts   orchestrates: ai.interpret → engine.execute → repo → narrate → emit
  services/presence.ts      tracks socket→character, joins/leaves Socket.IO location rooms
  transport/socket.ts   Socket.IO wiring (connect, login, action, disconnect)
  transport/http.ts     Fastify app (health, static serve in prod)
```

### Server-authoritative rule

All state changes start from a Socket.IO `game:*` event and end in
`repository` (the database). The presence and room-broadcast code never invents facts; it echoes
engine outcomes. `world:update` payloads to other players are generated only from committed events.

---

## 4. Request Flow (the vertical slice)

```text
Player types: "Ask the merchant if he knows anything about the missing guard."
   │  socket.emit('game:action', { text })
   ▼
GameService.handleAction(socket, text)
   │
   ├─ PresenceService → actor = character for this socket
   ├─ Context = buildWorldContext(actor)  (location, npcs present, exits, …)
   ▼
AIProvider.interpretAction(text, context)
   │  → StructuredIntent (zod)   e.g. { action: "say", target: "merchant", text: "…" }
   │  (mock provider: keyword patterns; LLM provider allowed later, same contract)
   ▼
engine.execute(intent, ctx)
   │  validate → execute → commit → returns Outcome { correct: Boolean, events, deltas }
   ▼
repository.apply(outcome, events)          ← database write, only here
   ▼
EventBus.dispatch(events)                  ← NPC memory, witness, future systems
   ▼
AIProvider.generateNarration(outcome)      ← flavor text from FACTS, never fabricated state
   ▼
socket.emit('game:result', { outcome, narrative, roomSnapshot })
+ socket.to(room).emit('world:update', …)  ← only committed deltas
```

---

## 5. Event System

- Events are the **objective truth**. Example rows: `PLAYER_MOVED`, `PLAYER_SPOKE`,
  `NPC_MEMORY_GAINED`, plus future `ITEM_STOLEN`, `CRIME_REPORTED`, `RUMOR_SPREAD`, `LAW_CHANGED`.
- `EventBus.dispatch` runs listeners **synchronously** so the world's reactions are deterministic
  and testable. Listeners react to committed events; they never mutate state directly.
- Reactors today: memory recorder (NPCs remember notable speech/acts), witness recorder (present
  actors logged for a happening). These prove the "world remembers" promise.

---

## 6. AI Provider Abstraction

```text
interface AIProvider {
  interpretAction(input, context): Promise<Interpretation>
  generateNarration(outcome): Promise<string>
  generateDialogue(req): Promise<string>
  summarizeMemory(req): Promise<string>
}
```

- Selected by `AI_PROVIDER` env: `mock` (default) with an `openai`-shaped slot to follow.
- The mock provider is deterministic: regex/keyword rules classify the free-text into a
  `StructuredIntent` and templated narrators turn `Outcome` facts into prose.
- The provider abstraction makes switching cheap and keeps the engine AI-proof by construction.

---

## 7. Real-Time & Presence

- One Node process; Socket.IO rooms keyed by `location:{id}`.
- A character is in exactly one location; presence mirrors that exactly.
- Messages delivered:
  - `game:result` — to the acting player (their outcome + narration).
  - `world:update` — to other players in the same room (movement in/out, speech, notable events).
  - `room:snapshot` — full nearby list on connection/movement/layout changes.
- Later, a `tick` (simulation cycle) will run in the same process or a ported worker using the
  same engine.

---

## 8. Persistence & Portability

- Repository port in the engine: read/write of characters, locations, NPCs, memories, events.
- Concrete implementation: Drizzle ORM over SQLite (better-sqlite3) in the server.
- The engine's `inMemoryRepository` doubles as the test/simulation world.
- Moving to hosted Postgres = new Drizzle driver + dialect migration of `db/schema.ts` only.
  See `DEPLOYMENT.md`.