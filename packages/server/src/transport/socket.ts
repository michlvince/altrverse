import type { Server } from 'node:http';
import { Server as SocketServer, type Socket } from 'socket.io';
import type { Logger } from 'pino';
import { freeTextCommandSchema, loginSchema } from '@altrverse/engine';
import type { GameService } from '../services/gameService.js';
import { PresenceService } from '../services/presence.js';
import { WorldView } from '../services/worldView.js';
import { toCharacterView, type ActionResultPayload, type LoginResultPayload } from './dto.js';

const LOGIN_FAILED = 'game:login-failed';
const LOGIN_OK = 'game:login';
const RESULT = 'game:result';
const ERROR = 'game:error';
const SNAPSHOT = 'room:snapshot';
const WORLD_ENTER = 'world:enter';
const WORLD_LEAVE = 'world:leave';
const WORLD_SPEAK = 'world:speak';

export interface GameSocketDeps {
  service: GameService;
  presence: PresenceService;
  view: WorldView;
  logger: Logger;
}

/** Attach the real-time game transport to an HTTP server. */
export function attachSocket(httpServer: Server, deps: GameSocketDeps): SocketServer {
  const io = new SocketServer(httpServer, {
    cors: { origin: true, credentials: true },
    serveClient: false,
  });

  io.on('connection', (socket) => {
    deps.logger.info({ socket: socket.id }, 'socket connected');

    socket.on('game:login', (payload: unknown) => handleLogin(socket, payload, deps));
    socket.on('game:action', (payload: unknown) => handleAction(socket, payload, deps));
    socket.on('disconnect', () => handleDisconnect(socket, deps));
  });

  return io;
}

async function handleLogin(socket: Socket, payload: unknown, deps: GameSocketDeps) {
  try {
    const { name } = loginSchema.parse(payload);
    const playerId = slugPlayerId(name);

    const result = await deps.service.login(playerId, name);
    const character = await deps.service.getCharacter(result.characterId);
    if (!character) {
      socket.emit(LOGIN_FAILED, { message: 'Character creation failed.' });
      return;
    }

    deps.presence.assign({
      socketId: socket.id,
      playerId: result.playerId,
      characterId: result.characterId,
      name: result.name,
      locationId: character.locationId,
    });

    const room = await deps.view.buildRoom(character.locationId, character.id);
    await socket.join(locationRoom(character.locationId));

    const payloadOut: LoginResultPayload = {
      character: toCharacterView(character),
      room,
      narration: result.narration,
    };
    socket.emit(LOGIN_OK, payloadOut);

    // Announce arrival to everyone else in the room.
    socket.to(locationRoom(character.locationId)).emit(WORLD_ENTER, { name: character.name });
    socket.to(locationRoom(character.locationId)).emit(SNAPSHOT, room);
    deps.logger.info({ playerId, name }, 'login ok');
  } catch (err) {
    deps.logger.warn({ err }, 'login failed');
    socket.emit(LOGIN_FAILED, { message: err instanceof Error ? err.message : 'Login failed.' });
  }
}

async function handleAction(socket: Socket, payload: unknown, deps: GameSocketDeps) {
  const session = deps.presence.get(socket.id);
  if (!session) {
    socket.emit(ERROR, { message: 'You are not in the world. Reconnect and log in.' });
    return;
  }

  let text: string;
  try {
    text = freeTextCommandSchema.parse(payload).text;
  } catch {
    socket.emit(ERROR, { message: 'Commands are text. Try "look".' });
    return;
  }

  const before = session.locationId;
  const result = await deps.service.act(session.characterId, text);

  const character = await deps.service.getCharacter(session.characterId);
  if (!character) {
    socket.emit(ERROR, { message: 'Your character has vanished from the world.' });
    return;
  }
  const newLocationId = character.locationId;

  const out: ActionResultPayload = {
    ok: result.ok,
    message: result.message,
    narrative: result.narrative,
    character: toCharacterView(character),
    events: result.events,
  };

  if (newLocationId !== before) {
    // The character moved: leave old room, join new room, notify both.
    await socket.leave(locationRoom(before));
    await socket.join(locationRoom(newLocationId));
    deps.presence.move(socket.id, newLocationId);

    socket.to(locationRoom(before)).emit(WORLD_LEAVE, { name: character.name });
    socket.to(locationRoom(before)).emit(SNAPSHOT, await deps.view.buildRoom(before));

    socket.to(locationRoom(newLocationId)).emit(WORLD_ENTER, { name: character.name });
    socket.to(locationRoom(newLocationId)).emit(SNAPSHOT, await deps.view.buildRoom(newLocationId));
  } else if (result.roomVisible) {
    const target =
      result.events[0]?.target?.name ?? (result.events[0]?.data as Record<string, unknown>)?.addressedTo ?? null;
    socket.to(locationRoom(newLocationId)).emit(WORLD_SPEAK, {
      name: character.name,
      text: (result.events[0]?.data as Record<string, unknown>)?.text ?? null,
      target,
    });
  }

  const room = await deps.view.buildRoom(newLocationId, session.characterId);
  out.room = room;
  socket.emit(RESULT, out);
}

function handleDisconnect(socket: Socket, deps: GameSocketDeps) {
  const entry = deps.presence.remove(socket.id);
  if (!entry) return;
  const room = locationRoom(entry.locationId);
  socket.to(room).emit(WORLD_LEAVE, { name: entry.name });
  deps.view.buildRoom(entry.locationId).then((snapshot) => {
    socket.to(room).emit(SNAPSHOT, snapshot);
  });
  deps.logger.info({ socket: socket.id, name: entry.name }, 'socket disconnected');
}

function locationRoom(locationId: string): string {
  return `loc:${locationId}`;
}

function slugPlayerId(name: string): string {
  const slug = name.toLowerCase().trim().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
  return `player_${slug}`;
}