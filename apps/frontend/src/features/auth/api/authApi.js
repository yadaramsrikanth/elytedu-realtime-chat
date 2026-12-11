import axiosClient from '../../../api/axiosClient';

/**
 * Authenticates an existing user via POST /api/v1/auth/login.
 * @param {{ email: string, password: string }} credentials
 * @returns {Promise<{ success: boolean, message: string, data: { token: string, user: object } }>}
 */
export const loginUser = async ({ email, password }) => {
  const response = await axiosClient.post('/api/v1/auth/login', {
    email: email.trim(),
    password,
  });
  return response.data;
};

/**
 * Registers a new user via POST /api/v1/auth/register.
 * @param {{ username: string, email: string, password: string, confirmPassword: string }} payload
 * @returns {Promise<{ success: boolean, message: string, data: { user: object } }>}
 */
export const registerUser = async ({ username, email, password, confirmPassword }) => {
  const response = await axiosClient.post('/api/v1/auth/register', {
    username: username.trim(),
    email: email.trim(),
    password,
    confirmPassword,
  });
  return response.data;
};

/**
 * Resets a user's password using the simplified username-based flow via POST /api/v1/auth/forgot-password.
 * @param {{ username: string, newPassword: string, confirmPassword: string }} payload
 * @returns {Promise<{ success: boolean, message: string }>}
 */
export const forgotPassword = async ({ username, newPassword, confirmPassword }) => {
  const response = await axiosClient.post('/api/v1/auth/forgot-password', {
    username: username.trim(),
    newPassword,
    confirmPassword,
  });
  return response.data;
};

/**
 * Fetches the currently authenticated user's profile via GET /api/v1/auth/me.
 * @returns {Promise<{ success: boolean, message: string, data: { user: object } }>}
 */
export const getAuthenticatedUser = async () => {
  const response = await axiosClient.get('/api/v1/auth/me');
  return response.data;
};

/**
 * Normalizes Axios/API errors into safe, user-facing messages.
 * @param {unknown} error
 * @returns {{ message: string, fieldErrors: Record<string, string>|null }}
 */
export const parseAuthError = (error) => {
  const responseData = error?.response?.data;

  if (responseData && typeof responseData === 'object') {
    const fieldErrors =
      responseData.errors && typeof responseData.errors === 'object'
        ? responseData.errors
        : null;

    return {
      message:
        typeof responseData.message === 'string' && responseData.message.trim()
          ? responseData.message
          : 'Unable to complete the request. Please try again.',
      fieldErrors,
    };
  }

  if (error?.request) {
    return {
      message: 'Unable to reach the server. Please check your connection and try again.',
      fieldErrors: null,
    };
  }

  return {
    message: 'Something went wrong. Please try again.',
    fieldErrors: null,
  };
};
