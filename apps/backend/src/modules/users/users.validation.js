const { query, validationResult } = require('express-validator');
const { sendError } = require('../../utils/apiResponse');

const validateRequest = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  const errors = {};
  for (const error of result.array()) {
    if (!errors[error.path]) {
      errors[error.path] = error.msg;
    }
  }

  return sendError(res, 400, 'Please check the query parameters.', errors);
};

const getUsersValidation = [
  query('search')
    .optional()
    .isString()
    .withMessage('Search query must be a string.')
    .trim()
    .isLength({ max: 50 })
    .withMessage('Search query cannot exceed 50 characters.'),
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer.')
    .toInt(),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 })
    .withMessage('Limit must be an integer between 1 and 50.')
    .toInt(),
  validateRequest,
];

module.exports = {
  getUsersValidation,
};
