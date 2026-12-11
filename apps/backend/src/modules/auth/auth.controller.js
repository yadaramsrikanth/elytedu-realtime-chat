const authService = require('./auth.service');
const { sendSuccess } = require('../../utils/apiResponse');

const register = async (req, res, next) => {
  try {
    const { username, email, password } = req.body;
    const data = await authService.registerUser({ username, email, password });
    return sendSuccess(res, 201, 'Account created successfully.', data);
  } catch (error) {
    return next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const data = await authService.loginUser({ email, password });
    return sendSuccess(res, 200, 'Logged in successfully.', data);
  } catch (error) {
    return next(error);
  }
};

const forgotPassword = async (req, res, next) => {
  try {
    const { username, newPassword } = req.body;
    await authService.forgotPassword({ username, newPassword });
    return sendSuccess(res, 200, 'Password updated successfully.');
  } catch (error) {
    return next(error);
  }
};

const getMe = async (req, res, next) => {
  try {
    const data = await authService.getAuthenticatedUser(req.user.id);
    return sendSuccess(res, 200, 'Authenticated user retrieved successfully.', data);
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  register,
  login,
  forgotPassword,
  getMe,
};
