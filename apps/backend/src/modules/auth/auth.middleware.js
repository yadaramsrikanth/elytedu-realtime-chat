const { AppError } = require('../../utils/apiResponse');
const verifyToken = require('../../utils/verifyToken');

/**
 * Verifies the Bearer JWT from Authorization header and attaches req.user.id.
 */
const authMiddleware = (req, _res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError('Authentication token is missing.', 401));
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next(new AppError('Authentication token is missing.', 401));
  }

  try {
    const decoded = verifyToken(token);

    // Never trust client-supplied user IDs; rely strictly on verified JWT claims.
    req.user = { id: decoded.id };
    return next();
  } catch (error) {
    if (error.isOperational) {
      return next(error);
    }
    if (error.name === 'TokenExpiredError') {
      return next(new AppError('Token has expired. Please log in again.', 401));
    }
    if (error.name === 'JsonWebTokenError' || error.name === 'NotBeforeError') {
      return next(new AppError('Invalid authentication token.', 401));
    }
    return next(error);
  }
};

module.exports = authMiddleware;
