const jwt = require('jsonwebtoken');

/**
 * Generates a signed JWT access token for an authenticated user.
 * @param {string} userId
 * @returns {string}
 */
const generateToken = (userId) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not configured.');
  }

  const expiresIn = process.env.JWT_EXPIRES_IN || '1h';

  return jwt.sign({ id: userId.toString() }, secret, { expiresIn });
};

module.exports = generateToken;
