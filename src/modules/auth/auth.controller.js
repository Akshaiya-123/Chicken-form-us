const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/apiResponse');
const { env } = require('../../config/env');
const authService = require('./auth.service');

const setAuthCookie = (res, token) => {
  res.cookie('token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production',
    maxAge: env.jwtCookieExpiresIn * 24 * 60 * 60 * 1000,
  });
};

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body, req);
  setAuthCookie(res, result.token);
  return sendSuccess(res, {
    message: 'Login successful',
    data: {
      token: result.token,
      user: result.user,
      permissions: result.permissions,
    },
  });
});

const logout = asyncHandler(async (req, res) => {
  await authService.logout(req.user, req);
  res.clearCookie('token');
  return sendSuccess(res, { message: 'Logged out successfully' });
});

const forgotPassword = asyncHandler(async (req, res) => {
  const result = await authService.forgotPassword(req.body, req);
  return sendSuccess(res, {
    message: 'If an active account matches that email, password reset instructions have been processed.',
    data: result,
  });
});

const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.body, req);
  return sendSuccess(res, { message: 'Password reset successful. Please log in with your new password.' });
});

const changePassword = asyncHandler(async (req, res) => {
  await authService.changePassword(req.user._id, req.body, req);
  res.clearCookie('token');
  return sendSuccess(res, { message: 'Password changed successfully. Please log in again.' });
});

const getProfile = asyncHandler(async (req, res) => {
  const profile = await authService.getProfile(req.user);
  return sendSuccess(res, { message: 'Profile fetched', data: profile });
});

const updateProfile = asyncHandler(async (req, res) => {
  const profile = await authService.updateProfile(req.user._id, req.body, req);
  return sendSuccess(res, { message: 'Profile updated', data: profile });
});

module.exports = {
  login,
  logout,
  forgotPassword,
  resetPassword,
  changePassword,
  getProfile,
  updateProfile,
};
