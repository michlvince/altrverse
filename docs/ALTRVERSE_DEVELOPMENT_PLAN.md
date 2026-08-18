# ALTRVERSE — Development Plan

Status: **ACTIVE** · Version 0.1.0 · Author: ALTRVERSE engineering team

---

## 1. Current Architecture Assessment

A repository audit was performed (Aug 2026).

**Findings**

- No ALTRVERSE codebase existed at audit time. This is a greenfield project.
- The working environment contained only unrelated scaffolds (`space-game`, a Create React
  App boilerplate; `valentine`, a Next.js boilerplate) with no domain code, tests, or shared
  infrastructure.
- Available tooling on the target machine: Node v22, npm 10, Python 3.13, git.
- Conclusion: **nothing can be reused; everything must be proposed and built.**

**Reuse decision:** start from a clean, provider-agnostic foundation. No rewrites are possible
because nothing exists. All prior code is unrelated and will not be touched.

---

## 2. Guiding Architectural Principle

> **The AI is not the game engine.**

- The **game engine** owns every rule and every mutation of world state
  (stats, skills, inventory, money, combat, movement, ownership, laws, reputation, consequences).
- The **AI layer** understands intent, writes dialogue, narrates outcomes, and summarizes memory.
  It may *propose* actions. The deterministic engine *validates* and *executes* them.
- The AI never receives a database client or write access to game state.

Data flow is strictly:

```text
PLAYER INPUT
      │
      ▼
AI INTENT INTERPRETATION   → structured, typed intent (zod-validated)
      │
      ▼
GAME ENGINE VALIDATION     → is it legal? who is present? what rules apply?
      │
      ▼
GAME ENGINE EXECUTION      → the only place state changes
      │
      ▼
EVENT LOG                  → the world's factual record
      │
      ▼
AI NARRATION / NPC RESPONSE → flavor, never facts-by-fiat
      │
      ▼
PLAYER
```

---

## 3. Proposed Architecture

A **Node.js + TypeScript monorepo** with strict layering.

```text
                    ┌─────────────────────────────────────────┐
                    │                WEB CLIENT               │
                    │        (Vite + React, terminal UI)      │
                    └───────────────────┬─────────────────────┘
                                        │ Socket.IO (WebSocket)
                    ┌───────────────────▼─────────────────────┐
                    │                  SERVER                 │
                    │   Fastify  ·  Socket.IO  ·  Presence    │
                    │   GameService (orchestration)           │
                    │   AI provider abstraction (env-selected)│
                    │   Drizzle repositories (ports' impl)    │
                    └───────┬────────────────────────┬────────┘
                            │                        │
              ┌─────────────▼──────────────┐   ┌─────▼─────────────────────────┐
              │          ENGINE            │   │      PERSISTENCE              │
              │  @altrverse/engine (pure)  │   │ Drizzle ORM + SQLite (local)  │
              │  actions · events · rules  │   │ → migratable to Postgres      │
              │  ports (repo/AI/clock)     │   └──────────────────────────────┘
              └────────────────────────────┘
```

### Packages

| Package             | Responsibility                                                                                  |
| ------------------- | ----------------------------------------------------------------------------------------------- |
| `@altrverse/engine` | **Pure, deterministic game domain.** Types, intents (zod), actions, event bus, systems, ports.  |
| `@altrverse/server` | Fastify host, Socket.IO transport, player presence, Drizzle SQLite persistence, seeds, AI impls. |
| `@altrverse/web`    | Vite + React text interface. Thin client; zero game rules.                                      |

### Runtime model

- The server is a **persistent Node process** (not serverless). It holds WebSocket connections,
  game sessions, presence, and — later — the world simulation tick.
- The engine runs **in-process** now. Because the engine is pure and port-driven, the exact same
  engine can run in tests, in a simulation script, or in a future dedicated worker without changes.

---

## 4. MVP Definition

### ALTRVERSE: WORLD ONE

One persistent town ("Aldermere") with real place-based social, economic, and political texture.

**MVP scope (CORE):**

1. **Character creation & presence** — a player connects, creates/loads a character, and exists in
   a location, visible to other connected players in the same room.
2. **Location system** — hierarchical world → region → town → district → location, with exits.
3. **Free-text actions** — natural language input is interpreted, validated, executed, and narrated.
4. **Player speech & NPC memory** — what players say to NPCs is recorded as memories; the world
   begins to *remember*.
5. **Event log** — every executed action appends a typed event.
6. **Player status** — core attributes, a starter skill set, health, vitality, and money are real
   state with mechanical meaning.

**Deferred to Milestone 2+:** inventory/items, economy (buy/sell), reputation scoring, crime,
combat, organizations, politics, reality-vs-knowledge gossip system, LLM-backed AI provider.

---

## 5. Milestones

| # | Goal                                                                                          | Playable proof                                                                                     |
| - | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| 1 | **Canvas** — foundation + first vertical slice (THIS one)                                      | Connect → enter town → exist in a room → see nearby NPCs/players → act in free text → engine resolves → narrated → event recorded → world remembers |
| 2 | **Memory & reputation** — NPC memory growth, opinions, reputation dimensions                    | Help a merchant, and he later treats you differently. Word of your deeds spreads.                  |
| 3 | **Economy** — items, inventory, buying/selling, simple employment and businesses                | Earn, spend, stock a shop, hire a helper.                                                          |
| 4 | **Crime & consequence** — theft, witnesses, reporting, investigation, arrest path               | Steal in a guarded room and the guard is suspicious later; deed unseen stays unknown.               |
| 5 | **Combat** — stateful turn/round resolution                                                 | Have a fight in the yard; get hurt, heal, keep a grudge.                                           |
| 6 | **Organizations & politics** — generic org system, town government, taxes, unrest                | A faction forms; taxes rise; conversations drift toward discontent.                                 |
| 7 | **World ticking** — scheduled simulation, NPC schedules, rumor/information propagation          | Log out; the town has a day without you.                                                           |

---

## 6. Domain Model

Entities are modeled to support concrete mechanics only. Two views:

### Conceptual model (authoritative for design)

```text
User ─ Account of a real person
 └── Player ─ an active session/actor of the user
      └── Character ─ the persistent in-world being
            ├── Attributes  (STR/AGI/END/INT/PER/PRE)
            ├── Skills      (swordsmanship, persuasion, ... level + xp)
            ├── Location    (a single current node in the world graph)
            ├── Inventory   (def qty rows owned by the character)  [M2]
            ├── Money / Health / Vitality
            ├── Relationships (per-entity reputation dimensions)
            ├── Knowledge   (facts this character holds)          [M4]
            ├── Titles / Traits / Employment / LegalStatus        [later]
            └── Organizational memberships                         [M6]

World → Region → Town → District → Location (each location connects via exits)

NPC ─ tiered actors
 ├── Tier 1 Simulation (structured data)
 ├── Tier 2 Interactive  (+ memory, opinions, AI dialogue)  [M2]
 └── Tier 3 Important    (+ goals, strategy, secrets)       [later]

Event ─ the world's single factual record (typed, actor/target/location, JSON payload)

Reputation ─ entity ↔ entity dimension scores: trust/fear/respect/suspicion/hostility [M2]
Knowledge   ─ who knows what; separates objective truth from awareness               [M4]
Crime       ─ jurisdiction, evidence, witnesses, investigation state, consequences   [M4]
Organization─ generic: guild/business/movement/criminal house/mercenary company       [M6]
Business    ─ owner, inventory, employees, revenue, reputation (sub-type of org)      [M3]
```

### Persistence view (MVP tables)

SQLite via Drizzle ORM, §9. Domain tables do not leak engine logic.

- `worlds`, `regions`, `towns`, `districts`, `locations`, `location_exits`
- `players`, `characters`
- `attributes`, `skills` (normalized; one row per attribute/skill)
- `item_defs`, `inventory` (catalog + owned quanta — seeded, activated in M2/M3)
- `npcs`, `npc_memories`
- `events`
- `relationships` (reputation dimensions; activated M2)

Not yet tables (documented only): `knowledge`, `crimes`, `organizations`, `businesses`,
`factions`, `laws`, `titles`.

### Key modeling decisions

- Reputation is stored derivatively as entity-pair dimension rows (`relationships`), not one
  global score per character. There is **no** global reputation number.
- Knowledge will be a separate table later: objective fact (in the `events` log) vs. who holds
  awareness. The engine will never auto-broadcast facts to everyone.
- Attributes and skills are normalized so numeric mechanics stay inspectable and extensible.
- Items are a static catalog (`item_defs`) plus owned rows (`inventory`); no per-item identity
  is needed until provenance matters (M4).

---

## 7. Event Architecture

The event log is the backbone of the world. Every executed action produces a typed event, e.g.:

```text
PLAYER_CONNECTED, CHARACTER_CREATED, PLAYER_MOVED, PLAYER_SPOKE,
PLAYER_LOOKED, NPC_MEMORY_GAINED,  (later) ITEM_STOLEN, CRIME_REPORTED, ...
```

Design rules:

- Events are **append-only factual records** with `actor`, `target`, `location`, and typed `data`.
- The **EventBus** dispatches events synchronously to in-process listeners (systems). Systems react
  deterministically: e.g. a witness system or the NPC memory system reacts to `PLAYER_SPOKE`.
- Any event can be replayed later for simulation, gossip, or analytics.
- Future systems (rumors, investigation, reputation) are new listeners on the same bus — the bus
  itself does not change.

The MVP ships two listeners: **NPC memory** (record who said what to whom) and a minimal
**witness** hook (record who was present when something happened).

---

## 8. AI Integration Architecture

AI is a **pluggable service layer**, never a state authority.

```text
interface AIProvider {
  interpretAction(input, context): Promise<{ intent: StructuredIntent; confidence: number }>
  generateNarration(outcome): Promise<string>
  generateDialogue(request): Promise<string>
  summarizeMemory(request): Promise<string>
}
```

- The **mock provider** (default for development) is fully deterministic:
  a keyword pattern-matching interpreter + templated narrator. It ships in the box, needs no keys,
  and makes tests deterministic.
- An **OpenAI-compatible provider** is the next implementation behind the same interface
  (`AI_PROVIDER=mock|openai`). It must still return zod-validated intents only.
- Structured intent output is validated with **zod** before the engine will touch it.
- **Cost control:** Tier-1 NPCs never call AI. Dialogue/narration is cached or skipped where
  deterministic text suffices. AI is invoked on the smallest surface area possible.

Always:

```text
Player input → Provider.interpretAction → zod → engine.validate → engine.execute
```

Never: the AI writing game state directly.

---

## 9. Database Strategy

- **Local:** SQLite via **better-sqlite3** with the **Drizzle ORM** schema.
- Migrations are generated with `drizzle-kit` and applied with Drizzle's migrator on boot.
- The domain model is **not** designed around SQLite behavior. Drizzle schema is one thin layer;
  the engine talks only to a repository port.
- **PostgreSQL path:** switch the Drizzle driver and run a dialect migration of the thin schema
  layer only. The engine, actions, services, and tests are untouched.
- Repositories (implements `WorldRepository`) are the only code touching the database.

---

## 10. Real-Time Architecture

- **Server-authoritative.** Clients request; the server validates and executes. Never trust the
  client for money, state, combat, or permissions.
- **Socket.IO** over the Fastify HTTP server: rooms are named by location id, so a room message
  reaches everyone present.
- **PresenceService** tracks which character each socket acts as, and joins/leaves location rooms
  on connect / move / disconnect.
- Every state mutation goes through `GameService → engine → repository`, then a compact DTO is
  broadcast to the acting player and (where relevant) to the room.

---

## 11. Technical Risks

| Risk                                                          | Mitigation                                                                                    |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Native module (`better-sqlite3`) friction on Windows/Node     | Ships prebuilt binaries; pinned major version; fallback documented.                             |
| Scope creep (AI everywhere, or every system at once)          | Anti-feature-creep classification in §13; vertical slices per milestone.                        |
| AI output corrupts state                                      | AI never owns state; zod-validated intents only; narrator reads outcomes, not the DB.           |
| Single-threaded world scaling                                 | Engine is pure and port-driven; can move to a worker/sharded process per world later.           |
| Data migration to Postgres                                    | Engine never references SQL; Drizzle layer is thin and dialect-isolated.                        |
| Authentication as an afterthought                             | Explicitly deferred and documented; character is tied to a `players` row now, identity later.   |

---

## 12. Deferred Features

Explicitly deferred (design intent recorded, do not build yet):

- Authentication/accounts, save slots, server-side character naming collisions by policy
- Inventory & items (M3), economy, businesses
- Crime/investigation (M4), combat (M5)
- Organizations, politics, unrest/coup (M6)
- World ticking, NPC schedules, rumors/information propagation (M7)
- LLM-backed AI provider (available after milestone 1 as a drop-in via `AI_PROVIDER=openai`)
- Voice, graphics beyond terminal styling, mobile-only flows

---

## 13. Feature Classification Rule

Before building anything, classify it:

```text
CORE      — required for the current milestone's playable proof → build now
SUPPORTING— documented scaffolding that keeps CORE clean        → build minimal
EXPANSION — nice, depends on unfinished systems                 → needs explicit approval
DEFER     — conflicts with MVP or adds paid infra               → do not build
```

Anything marked EXPANSION or DEFER requires explicit approval, per the master directive.

---

## 14. Final Product Principles

1. **Player agency** — unexpected actions are always attempted; the world decides what is possible.
2. **World consistency** — behavior follows understandable, deterministic rules.
3. **Persistence** — actions leave lasting consequences (the event log never forgets).
4. **Information is not omniscient** — knowledge spreads only through witnesses, reports, rumors.
5. **Power has multiple paths** — wealth, politics, force, reputation, knowledge, relationships.
6. **Consequences create stories** — systems, not scripts, produce the stories.
7. **AI enhances the world** — AI describes and talks; it never replaces the rules.
8. **Build the world in layers** — a working small world beats a broken infinite universe.

> **The first vertical slice proves the core fantasy:**
> *a living world where a player can do something unexpected — and the world remembers.*