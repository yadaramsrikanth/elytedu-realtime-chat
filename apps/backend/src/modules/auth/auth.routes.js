const express = require('express');
const authController = require('./auth.controller');
const authMiddleware = require('./auth.middleware');
const {
  registerValidation,
  loginValidation,
  forgotPasswordValidation,
} = require('./auth.validation');

const router = express.Router();

router.post('/register', registerValidation, authController.register);
router.post('/login', loginValidation, authController.login);
router.post('/forgot-password', forgotPasswordValidation, authController.forgotPassword);
router.get('/me', authMiddleware, authController.getMe);

module.exports = router;
