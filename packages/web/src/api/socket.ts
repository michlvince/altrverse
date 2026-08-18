import { io, type Socket } from 'socket.io-client';

/**
 * Connects to the game server. In development Vite proxies `/socket.io` to the
 * game server; in production `VITE_PUBLIC_GAME_URL` may point at it directly.
 */
export function connectGame(): Socket {
  const target = (import.meta.env.VITE_PUBLIC_GAME_URL as string | undefined)?.trim();
  const socket = target ? io(target, { transports: ['websocket'] }) : io();
  socket.on('connect_error', () => {
    /* surfaced through the UI log via game:error later; keep transport alive */
  });
  return socket;
}