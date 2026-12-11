const { body, validationResult } = require('express-validator');
const { sendError } = require('../../utils/apiResponse');

const usernameRule = (fieldName = 'username') =>
  body(fieldName)
    .trim()
    .notEmpty()
    .withMessage('Username is required.')
    .bail()
    .isLength({ min: 3, max: 20 })
    .withMessage('Username must be between 3 and 20 characters.')
    .bail()
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage('Username can only contain letters, numbers, and underscores.');

const emailRule = () =>
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required.')
    .bail()
    .isEmail()
    .withMessage('Please enter a valid email address.')
    .toLowerCase();

const passwordRule = (fieldName = 'password') =>
  body(fieldName)
    .notEmpty()
    .withMessage('Password is required.')
    .bail()
    .isLength({ min: 8 })
    .withMessage('Password must contain at least 8 characters.')
    .bail()
    .matches(/[A-Z]/)
    .withMessage('Password must contain at least one uppercase letter.')
    .bail()
    .matches(/[a-z]/)
    .withMessage('Password must contain at least one lowercase letter.')
    .bail()
    .matches(/[0-9]/)
    .withMessage('Password must contain at least one number.')
    .bail()
    .matches(/[^A-Za-z0-9]/)
    .withMessage('Password must contain at least one special character.');

const confirmPasswordRule = (passwordField = 'password', confirmField = 'confirmPassword') =>
  body(confirmField)
    .notEmpty()
    .withMessage('Confirm password is required.')
    .bail()
    .custom((value, { req }) => value === req.body[passwordField])
    .withMessage('Passwords do not match.');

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

  return sendError(res, 400, 'Please check the submitted information.', errors);
};

const registerValidation = [
  usernameRule('username'),
  emailRule(),
  passwordRule('password'),
  confirmPasswordRule('password', 'confirmPassword'),
  validateRequest,
];

const loginValidation = [
  emailRule(),
  body('password').notEmpty().withMessage('Password is required.'),
  validateRequest,
];

const forgotPasswordValidation = [
  body('username').trim().notEmpty().withMessage('Username is required.'),
  passwordRule('newPassword'),
  confirmPasswordRule('newPassword', 'confirmPassword'),
  validateRequest,
];

module.exports = {
  registerValidation,
  loginValidation,
  forgotPasswordValidation,
};
