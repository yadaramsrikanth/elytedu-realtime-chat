import { io } from 'socket.io-client';

const resolveSocketOrigin = (apiBaseUrl) => {
  if (!apiBaseUrl || typeof apiBaseUrl !== 'string') {
    return undefined;
  }

  const trimmed = apiBaseUrl.trim();
  if (!trimmed) {
    return undefined;
  }

  try {
    return new URL(trimmed).origin;
  } catch {
    return trimmed.replace(/\/api\/v1\/?$/, '') || undefined;
  }
};

const SOCKET_URL = resolveSocketOrigin(import.meta.env?.VITE_API_BASE_URL);

export const socket = io(SOCKET_URL, {
  autoConnect: false,
});

export const connectSocket = () => {
  const token = localStorage.getItem('token');
  if (!token) {
    return false;
  }

  // Always refresh auth with the latest token before connecting.
  socket.auth = { token };

  if (!socket.connected) {
    socket.connect();
  }

  return true;
};

export const disconnectSocket = () => {
  socket.auth = {};

  if (socket.connected || socket.active) {
    socket.disconnect();
  }
};

export { resolveSocketOrigin };
