const jwt = require('jsonwebtoken');
const { AppError } = require('./apiResponse');

/**
 * Verifies a JWT access token using the configured secret and returns its decoded payload.
 * @param {string} token
 * @returns {import('jsonwebtoken').JwtPayload}
 */
const verifyToken = (token) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured.');
  }

  const decoded = jwt.verify(token, secret);
  if (!decoded || !decoded.id) {
    throw new AppError('Invalid authentication token.', 401);
  }

  return decoded;
};

module.exports = verifyToken;
