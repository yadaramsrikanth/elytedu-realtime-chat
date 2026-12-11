class AppError extends Error {
  /**
   * Operational error with an HTTP status code and optional field errors.
   * @param {string} message
   * @param {number} statusCode
   * @param {Record<string, string>|null} [errors]
   */
  constructor(message, statusCode = 500, errors = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true;
  }
}

const sendSuccess = (res, statusCode, message, data = null) => {
  const payload = {
    success: true,
    message,
  };

  if (data !== null && data !== undefined) {
    payload.data = data;
  }

  return res.status(statusCode).json(payload);
};

const sendError = (res, statusCode, message, errors = null) => {
  const payload = {
    success: false,
    message,
  };

  if (errors && Object.keys(errors).length > 0) {
    payload.errors = errors;
  }

  return res.status(statusCode).json(payload);
};

module.exports = {
  AppError,
  sendSuccess,
  sendError,
};
