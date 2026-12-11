const verifyToken = require('../utils/verifyToken');

/**
 * Socket.IO middleware that verifies the JWT from socket.handshake.auth.token
 * and attaches the authenticated user ID to socket.user.
 */
const socketAuth = (socket, next) => {
  const token = socket.handshake?.auth?.token;

  if (!token || typeof token !== 'string' || !token.trim()) {
    return next(new Error('Authentication token is missing.'));
  }

  try {
    const decoded = verifyToken(token.trim());
    socket.user = { id: decoded.id };
    return next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return next(new Error('Token has expired. Please log in again.'));
    }
    return next(new Error('Invalid authentication token.'));
  }
};

module.exports = socketAuth;
