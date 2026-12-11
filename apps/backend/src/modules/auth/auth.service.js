const User = require('../../models/user.model');
const generateToken = require('../../utils/generateToken');
const { AppError } = require('../../utils/apiResponse');

const formatSafeUser = (user) => ({
  id: user._id.toString(),
  username: user.username,
  email: user.email,
});

/**
 * Registers a new user after ensuring username and email are unique.
 * @param {{ username: string, email: string, password: string }} payload
 */
const registerUser = async ({ username, email, password }) => {
  const normalizedUsername = username.trim();
  const normalizedEmail = email.trim().toLowerCase();

  const existingUser = await User.findOne({
    $or: [{ username: normalizedUsername }, { email: normalizedEmail }],
  });

  if (existingUser) {
    if (existingUser.username === normalizedUsername) {
      throw new AppError('Username is already taken.', 409);
    }
    throw new AppError('Email is already registered.', 409);
  }

  const user = await User.create({
    username: normalizedUsername,
    email: normalizedEmail,
    password,
  });

  return {
    user: formatSafeUser(user),
  };
};

/**
 * Authenticates a user by email and password and issues a JWT access token.
 * @param {{ email: string, password: string }} payload
 */
const loginUser = async ({ email, password }) => {
  const normalizedEmail = email.trim().toLowerCase();

  const user = await User.findOne({ email: normalizedEmail }).select('+password');
  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password.', 401);
  }

  const token = generateToken(user._id);

  return {
    token,
    user: formatSafeUser(user),
  };
};

/**
 * Simplified assignment/demo password-reset flow by username (no email/OTP verification).
 * @param {{ username: string, newPassword: string }} payload
 */
const forgotPassword = async ({ username, newPassword }) => {
  const normalizedUsername = username.trim();

  const user = await User.findOne({ username: normalizedUsername }).select('+password');
  if (!user) {
    throw new AppError('No account found with that username.', 404);
  }

  user.password = newPassword;
  await user.save();
};

/**
 * Retrieves safe profile data for the authenticated user ID.
 * @param {string} userId
 */
const getAuthenticatedUser = async (userId) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('Authenticated user not found.', 404);
  }

  return {
    user: formatSafeUser(user),
  };
};

module.exports = {
  registerUser,
  loginUser,
  forgotPassword,
  getAuthenticatedUser,
};
