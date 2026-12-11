const express = require('express');
const authMiddleware = require('../auth/auth.middleware');
const { getUsersValidation } = require('./users.validation');
const usersController = require('./users.controller');

const router = express.Router();

router.get('/', authMiddleware, getUsersValidation, usersController.getUsers);

module.exports = router;
