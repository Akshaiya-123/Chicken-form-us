const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { env } = require('../config/env');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

const extractToken = (req) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies && req.cookies.token) {
    return req.cookies.token;
  }
  return null;
};

const computeEffectivePermissions = (user) => {
  const perms = new Set(Array.isArray(user.role?.permissions) ? user.role.permissions : []);
  if (Array.isArray(user.extraPermissions)) {
    for (const key of user.extraPermissions) perms.add(key);
  }
  if (Array.isArray(user.deniedPermissions)) {
    for (const key of user.deniedPermissions) perms.delete(key);
  }
  return perms;
};

const authenticate = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) {
    throw new AppError(401, 'Authentication required', undefined, 'AUTH_REQUIRED');
  }

  const decoded = jwt.verify(token, env.jwtSecret);
  const user = await User.findById(decoded.sub).populate('role');

  if (!user || !user.isActive) {
    throw new AppError(401, 'User account is inactive or no longer exists', undefined, 'ACCOUNT_INACTIVE');
  }

  if (!user.role || !user.role.isActive) {
    throw new AppError(403, 'Assigned role is inactive or missing', undefined, 'ROLE_INACTIVE');
  }

  if (typeof decoded.tokenVersion === 'number' && decoded.tokenVersion !== user.tokenVersion) {
    throw new AppError(401, 'Session has been invalidated. Please log in again.', undefined, 'TOKEN_REVOKED');
  }

  if (user.passwordChangedAt && decoded.iat) {
    const changedAtSec = Math.floor(user.passwordChangedAt.getTime() / 1000);
    if (changedAtSec > decoded.iat + 1) {
      throw new AppError(401, 'Password was recently changed. Please log in again.', undefined, 'PASSWORD_CHANGED');
    }
  }

  req.user = user;
  req.userPermissions = computeEffectivePermissions(user);
  next();
});

module.exports = authenticate;
