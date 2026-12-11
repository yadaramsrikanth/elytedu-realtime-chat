const { sendError } = require('../utils/apiResponse');

const formatMongooseValidationError = (err) => {
  const errors = {};
  for (const [field, detail] of Object.entries(err.errors || {})) {
    errors[field] = detail.message;
  }
  return errors;
};

const formatDuplicateKeyError = (err) => {
  const key = Object.keys(err.keyPattern || err.keyValue || {})[0];
  if (key === 'username') {
    return 'Username is already taken.';
  }
  if (key === 'email') {
    return 'Email is already registered.';
  }
  return 'A record with these details already exists.';
};

// Centralized error handler: maps known operational/DB errors to safe client messages.
const errorMiddleware = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err.isOperational) {
    return sendError(res, err.statusCode, err.message, err.errors);
  }

  if (err.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    return sendError(res, 400, 'Invalid JSON payload.');
  }

  if (err.name === 'ValidationError') {
    return sendError(
      res,
      400,
      'Please check the submitted information.',
      formatMongooseValidationError(err)
    );
  }

  if (err.code === 11000) {
    return sendError(res, 409, formatDuplicateKeyError(err));
  }

  if (err.name === 'CastError') {
    return sendError(res, 400, 'Invalid identifier format.');
  }

  if (err.name === 'TokenExpiredError') {
    return sendError(res, 401, 'Token has expired. Please log in again.');
  }

  if (err.name === 'JsonWebTokenError') {
    return sendError(res, 401, 'Invalid authentication token.');
  }

  if (process.env.NODE_ENV !== 'production') {
    console.error('Unhandled error:', err);
  }

  return sendError(res, 500, 'An unexpected error occurred. Please try again later.');
};

module.exports = errorMiddleware;
