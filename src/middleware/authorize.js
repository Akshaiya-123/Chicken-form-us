const AppError = require('../utils/AppError');
const { env } = require('../config/env');

const requirePermissions = (...requiredPermissions) => (req, _res, next) => {
  if (!req.user) {
    return next(new AppError(401, 'Authentication required', undefined, 'AUTH_REQUIRED'));
  }

  if (req.user.role && req.user.role.slug === 'super-admin') {
    return next();
  }

  const permSet = req.userPermissions || new Set();
  const missing = requiredPermissions.filter((key) => !permSet.has(key));
  if (missing.length > 0) {
    return next(
      new AppError(
        403,
        'Insufficient permissions to perform this action',
        { missingPermissions: missing },
        'FORBIDDEN'
      )
    );
  }

  return next();
};

const requireAnyPermission = (...candidatePermissions) => (req, _res, next) => {
  if (!req.user) {
    return next(new AppError(401, 'Authentication required', undefined, 'AUTH_REQUIRED'));
  }

  if (req.user.role && req.user.role.slug === 'super-admin') {
    return next();
  }

  const permSet = req.userPermissions || new Set();
  const allowed = candidatePermissions.some((key) => permSet.has(key));
  if (!allowed) {
    return next(
      new AppError(
        403,
        'Insufficient permissions to perform this action',
        { requiredAnyOf: candidatePermissions },
        'FORBIDDEN'
      )
    );
  }

  return next();
};

const requireRoles = (...allowedRoleSlugs) => (req, _res, next) => {
  if (!req.user || !req.user.role) {
    return next(new AppError(401, 'Authentication required', undefined, 'AUTH_REQUIRED'));
  }

  if (!allowedRoleSlugs.includes(req.user.role.slug)) {
    return next(
      new AppError(
        403,
        'Role is not authorized for this resource',
        { allowedRoles: allowedRoleSlugs },
        'FORBIDDEN_ROLE'
      )
    );
  }

  return next();
};

const assertNotSelfApproval = (submittedById, currentUser, actionLabel = 'approve') => {
  if (!submittedById || !currentUser) return;
  if (String(submittedById) !== String(currentUser._id)) return;

  const isExplicitlyAuthorized =
    env.allowSelfApproval === true && Boolean(currentUser.role?.allowSelfApproval);

  if (!isExplicitlyAuthorized) {
    throw new AppError(
      403,
      `Self-approval rule violation: you cannot ${actionLabel} your own submitted entry unless explicitly authorized.`,
      undefined,
      'SELF_APPROVAL_FORBIDDEN'
    );
  }
};

module.exports = {
  requirePermissions,
  requireAnyPermission,
  requireRoles,
  assertNotSelfApproval,
};
