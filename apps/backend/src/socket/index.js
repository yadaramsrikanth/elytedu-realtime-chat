const { Server } = require('socket.io');
const socketAuth = require('./socketAuth');
const registerChatHandlers = require('./chat.handlers');

const DEFAULT_CLIENT_URL = 'http://localhost:5173';

/**
 * Initializes and attaches Socket.IO to the provided HTTP server.
 * @param {import('http').Server} httpServer
 * @returns {Server}
 */
const initSocket = (httpServer) => {
  const clientUrl = process.env.CLIENT_URL || DEFAULT_CLIENT_URL;

  const io = new Server(httpServer, {
    cors: {
      origin: clientUrl,
      methods: ['GET', 'POST'],
    },
  });

  io.use(socketAuth);

  io.on('connection', (socket) => {
    const userRoom = `user:${socket.user.id}`;
    socket.join(userRoom);

    registerChatHandlers(io, socket);

    socket.on('disconnect', (reason) => {
      if (process.env.NODE_ENV !== 'production') {
        console.log(`Socket disconnected for ${userRoom}: ${reason}`);
      }
    });
  });

  return io;
};

module.exports = initSocket;
