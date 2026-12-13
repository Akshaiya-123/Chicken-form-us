const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../../models/User');
const { env } = require('../../config/env');
const AppError = require('../../utils/AppError');
const { sendEmail } = require('../../services/email.service');
const { logAudit } = require('../../services/audit.service');

const signToken = (user) =>
  jwt.sign(
    {
      sub: String(user._id),
      role: user.role?.slug || undefined,
      tokenVersion: user.tokenVersion,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );

const sanitizeUserPayload = (userDoc, effectivePermissions = []) => ({
  id: userDoc._id,
  name: userDoc.name,
  email: userDoc.email,
  phone: userDoc.phone,
  isActive: userDoc.isActive,
  lastLoginAt: userDoc.lastLoginAt,
  role: userDoc.role
    ? {
        id: userDoc.role._id,
        name: userDoc.role.name,
        slug: userDoc.role.slug,
        allowSelfApproval: Boolean(userDoc.role.allowSelfApproval),
      }
    : null,
  permissions: effectivePermissions,
});

const FRONTEND_PERMISSION_MAP = {
  'dashboard:read': ['farm.dashboard.view', 'feed.dashboard.view'],
  'poultry.chicks:read': ['farm.chicks.view'],
  'poultry.growers:read': ['farm.growers.view'],
  'poultry.batchTransfers:create': ['farm.growers.transfer'],
  'poultry.layers:read': ['farm.layers.view'],
  'poultry.eggProduction:read': ['farm.eggs.view'],
  'poultry.eggProduction:create': ['farm.daily_entry.create'],
  'poultry.eggStock:read': ['farm.egg_stock.view'],
  'poultry.mandalSales:read': ['farm.sales.view', 'farm.mandal_sales.view'],
  'poultry.mandalSales:update': ['farm.sales.discount'],
  'poultry.directSales:read': ['farm.direct_sales.view'],
  'poultry.mandals:read': ['farm.mandals.view'],
  'poultry.trips:read': ['farm.trips.view'],
  'poultry.customers:read': ['farm.customers.view'],
  'poultry.doctors:read': ['farm.doctors.view'],
  'poultry.vaccines:read': ['farm.vaccines.view'],
  'poultry.expenses:read': ['farm.expenses.view'],
  'poultry.attendance:read': ['farm.attendance.view'],
  'poultry.stockVerification:read': ['farm.verification.view'],
  'reports:read': ['reports.view', 'feed.reports.view'],
  'feed.suppliers:read': ['feed.suppliers.view'],
  'feed.products:read': ['feed.materials.view'],
  'feed.medicines:read': ['feed.medicines.view'],
  'feed.purchases:read': ['feed.purchases.view'],
  'feed.weighments:read': ['feed.weighment.view'],
  'feed.qualityChecks:read': ['feed.quality.view'],
  'feed.rejections:read': ['feed.rejections.view'],
  'feed.formulas:read': ['feed.formulas.view'],
  'feed.production:read': ['feed.production.view'],
  'feed.stock:read': ['feed.stock.view'],
  'feed.receipts:read': ['feed.payments.view'],
  'users:read': ['admin.users.view'],
  'roles:read': ['admin.roles.view', 'admin.permissions.view', 'admin.settings.view'],
};

const computePermissionsArray = (user) => {
  const set = new Set(Array.isArray(user.role?.permissions) ? user.role.permissions : []);
  if (Array.isArray(user.extraPermissions)) {
    user.extraPermissions.forEach((p) => set.add(p));
  }
  if (Array.isArray(user.deniedPermissions)) {
    user.deniedPermissions.forEach((p) => set.delete(p));
  }

  for (const key of Array.from(set)) {
    const mapped = FRONTEND_PERMISSION_MAP[key];
    if (mapped) {
      mapped.forEach((alias) => set.add(alias));
    }
  }

  if (user.role?.slug === 'super-admin') {
    set.add('*');
  }

  return Array.from(set);
};

const login = async ({ email, password }, req) => {
  const user = await User.findOne({ email: email.toLowerCase() })
    .select('+passwordHash')
    .populate('role');

  if (!user) {
    throw new AppError(401, 'Invalid email or password', undefined, 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw new AppError(403, 'Account is deactivated. Contact administrator.', undefined, 'ACCOUNT_INACTIVE');
  }

  if (!user.role || !user.role.isActive) {
    throw new AppError(403, 'Assigned role is inactive or missing.', undefined, 'ROLE_INACTIVE');
  }

  const matches = await user.comparePassword(password);
  if (!matches) {
    throw new AppError(401, 'Invalid email or password', undefined, 'INVALID_CREDENTIALS');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signToken(user);
  const permissions = computePermissionsArray(user);

  await logAudit({
    userId: user._id,
    action: 'AUTH_LOGIN',
    entityType: 'User',
    entityId: user._id,
    req,
  });

  return {
    token,
    user: sanitizeUserPayload(user, permissions),
    permissions,
  };
};

const logout = async (user, req) => {
  await User.findByIdAndUpdate(user._id, { $inc: { tokenVersion: 1 } });

  await logAudit({
    userId: user._id,
    action: 'AUTH_LOGOUT',
    entityType: 'User',
    entityId: user._id,
    req,
  });
};

const forgotPassword = async ({ email }, req) => {
  const user = await User.findOne({ email: email.toLowerCase(), isActive: true });
  if (!user) {
    return {
      accepted: true,
      emailDelivered: false,
    };
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  user.resetPasswordTokenHash = tokenHash;
  user.resetPasswordExpires = new Date(Date.now() + 30 * 60 * 1000);
  await user.save();

  const resetUrl = `${env.clientUrl}/reset-password?token=${rawToken}`;
  const mailResult = await sendEmail({
    to: user.email,
    subject: 'N.S.R Poultry Farms & Feeds - Password Reset Request',
    text: `Use the following token to reset your password (valid for 30 minutes): ${rawToken}\nReset Link: ${resetUrl}`,
  });

  await logAudit({
    userId: user._id,
    action: 'AUTH_FORGOT_PASSWORD_REQUESTED',
    entityType: 'User',
    entityId: user._id,
    req,
  });

  return {
    accepted: true,
    emailDelivered: mailResult.sent,
  };
};

const resetPassword = async ({ token, newPassword }, req) => {
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const user = await User.findOne({
    resetPasswordTokenHash: tokenHash,
    resetPasswordExpires: { $gt: new Date() },
    isActive: true,
  }).select('+resetPasswordTokenHash +resetPasswordExpires');

  if (!user) {
    throw new AppError(400, 'Password reset token is invalid or expired', undefined, 'INVALID_RESET_TOKEN');
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  user.passwordChangedAt = new Date();
  user.tokenVersion += 1;
  user.resetPasswordTokenHash = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();

  await logAudit({
    userId: user._id,
    action: 'AUTH_PASSWORD_RESET',
    entityType: 'User',
    entityId: user._id,
    req,
  });
};

const changePassword = async (userId, { currentPassword, newPassword }, req) => {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw new AppError(404, 'User not found');

  const valid = await user.comparePassword(currentPassword);
  if (!valid) {
    throw new AppError(400, 'Current password is incorrect', undefined, 'INVALID_CURRENT_PASSWORD');
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  user.passwordChangedAt = new Date();
  user.tokenVersion += 1;
  await user.save();

  await logAudit({
    userId: user._id,
    action: 'AUTH_PASSWORD_CHANGED',
    entityType: 'User',
    entityId: user._id,
    req,
  });
};

const getProfile = async (user) => {
  const permissions = computePermissionsArray(user);
  return sanitizeUserPayload(user, permissions);
};

const updateProfile = async (userId, { name, phone }, req) => {
  const user = await User.findById(userId).populate('role');
  if (!user) throw new AppError(404, 'User not found');

  const prev = { name: user.name, phone: user.phone };
  if (name !== undefined) user.name = name;
  if (phone !== undefined) user.phone = phone;
  user.updatedBy = user._id;
  await user.save();

  await logAudit({
    userId: user._id,
    action: 'AUTH_PROFILE_UPDATED',
    entityType: 'User',
    entityId: user._id,
    previousValues: prev,
    newValues: { name: user.name, phone: user.phone },
    req,
  });

  return sanitizeUserPayload(user, computePermissionsArray(user));
};

module.exports = {
  login,
  logout,
  forgotPassword,
  resetPassword,
  changePassword,
  getProfile,
  updateProfile,
};
