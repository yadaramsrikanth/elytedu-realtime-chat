const { body, param, query, validationResult } = require('express-validator');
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

  return sendError(res, 400, 'Please check the request parameters.', errors);
};

const conversationUserValidation = [
  param('userId').isMongoId().withMessage('Invalid user ID format.'),
  validateRequest,
];

const conversationMessagesValidation = [
  param('conversationId')
    .isMongoId()
    .withMessage('Invalid conversation ID format.'),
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

const messageIdValidation = [
  param('messageId').isMongoId().withMessage('Invalid message ID format.'),
  validateRequest,
];

const editMessageValidation = [
  param('messageId').isMongoId().withMessage('Invalid message ID format.'),
  body('text')
    .isString()
    .withMessage('Message text must be a string.')
    .trim()
    .notEmpty()
    .withMessage('Message text cannot be empty.')
    .isLength({ max: 5000 })
    .withMessage('Message text cannot exceed 5000 characters.'),
  validateRequest,
];

const conversationUploadSignatureValidation = [
  param('conversationId')
    .isMongoId()
    .withMessage('Invalid conversation ID format.'),
  validateRequest,
];

module.exports = {
  conversationUserValidation,
  conversationMessagesValidation,
  messageIdValidation,
  editMessageValidation,
  conversationUploadSignatureValidation,
  conversationIdValidation: conversationUploadSignatureValidation,
};
