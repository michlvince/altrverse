import { describe, expect, it, afterAll } from 'vitest';
import { io, type Socket } from 'socket.io-client';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadConfig } from '../src/config.js';
import { boot, type BootResult } from '../src/index.js';

/**
 * End-to-end proof of the first vertical slice over the real transport:
 * connect → login → room snapshot → free-text action → engine → event → narrative.
 */

let server: BootResult;
let cliA: Socket;
let cliB: Socket;
let dir: string;

async function connectClient(url: string, namespace = ''): Promise<Socket> {
  const sock = io(`${url}${namespace}`, { transports: ['websocket'], reconnection: false });
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('connect timeout')), 5000);
    sock.once('connect', () => {
      clearTimeout(timer);
      resolve();
    });
    sock.once('connect_error', (err: Error) => {
      clearTimeout(timer);
      reject(err);
    });
  });
  return sock;
}

function onEvent<T>(socket: Socket, event: string, timeoutMs = 5000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`timeout waiting for '${event}'`));
    }, timeoutMs);
    const handler = (payload: T) => {
      clearTimeout(timer);
      socket.off(event, handler);
      resolve(payload);
    };
    socket.once(event, handler);
  });
}

async function setup() {
  dir = mkdtempSync(join(tmpdir(), 'altrverse-integration-'));
  const config = loadConfig({
    NODE_ENV: 'test',
    PORT: '0',
    HOST: '127.0.0.1',
    DATABASE_PATH: join(dir, 'test.sqlite'),
    DB_SEED: 'true',
    AI_PROVIDER: 'mock',
    LOG_LEVEL: 'silent',
    WEB_ORIGIN: 'http://localhost:5173',
  });
  server = await boot(config);

  const url = server.url;
  cliA = await connectClient(url);
  cliB = await connectClient(url);
}

describe('vertical slice integration', () => {
  afterAll(async () => {
    cliA?.close();
    cliB?.close();
    await server?.close();
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  it('proves the full loop end-to-end for two players', async () => {
    await setup();

    // 1. Two players enter the world.
    const loginA = onEvent<{ character: { name: string }; room: { location: { name: string } } }>(cliA, 'game:login');
    cliA.emit('game:login', { name: 'Kara' });
    const sessionA = await loginA;
    expect(sessionA.character.name).toBe('Kara');
    expect(sessionA.room.location.name).toBe('The Resting Bull Tavern');

    // Kara should be notified of Milo entering the same room.
    const enterPromise = onEvent<{ name: string }>(cliA, 'world:enter');
    cliB.emit('game:login', { name: 'Milo' });
    const entered = await enterPromise;
    expect(entered.name).toBe('Milo');

    // 2. Nearby entities are retrievable in real time.
    const snapshot = await waitForSnapshot(cliA);
    const names = snapshot.actors.map((a: { name: string }) => a.name);
    expect(names).toContain('Milo');
    expect(names).toContain('Bran');

    // 3. Free-text action → engine → event → narrative (Milo sees the speech).
    const resultP = onEvent<{ ok: boolean; narrative: string; events: { type: string }[] }>(cliA, 'game:result');
    const speakP = onEvent<{ name: string; text: string }>(cliB, 'world:speak');
    cliA.emit('game:action', { text: 'say hello' });
    const [result, spoken] = await Promise.all([resultP, speakP]);
    expect(result.ok).toBe(true);
    expect(result.events[0].type).toBe('PLAYER_SPOKE');
    expect(spoken.name).toBe('Kara');
    expect(spoken.text).toBe('hello');

    // 4. Movement is broadcast and updates both rooms.
    const moveResultP = onEvent<{ ok: boolean; character: { locationId: string } }>(cliA, 'game:result');
    const leaveP = onEvent<{ name: string }>(cliB, 'world:leave');
    cliA.emit('game:action', { text: 'go south' });
    const [moveResult, leaver] = await Promise.all([moveResultP, leaveP]);
    expect(moveResult.ok).toBe(true);
    expect(moveResult.character.locationId).toBe('loc_town_square');
    expect(leaver.name).toBe('Kara');
  }, 20000);
});

function waitForSnapshot(socket: Socket, timeoutMs = 5000): Promise<{
  actors: { name: string; kind: string }[];
  location: { name: string };
}> {
  return onEvent(socket, 'room:snapshot', timeoutMs);
}