const bcrypt = require('bcryptjs');
const User = require('../../models/User');
const Role = require('../../models/Role');
const AppError = require('../../utils/AppError');
const { parsePagination, buildPaginationMeta } = require('../../utils/pagination');
const { logAudit } = require('../../services/audit.service');

const listUsers = async (query = {}) => {
  const { page, limit, skip, sort } = parsePagination(query);
  const filter = {};
  if (query.isActive !== undefined) {
    filter.isActive = query.isActive === 'true' || query.isActive === true;
  }
  if (query.role) {
    filter.role = query.role;
  }
  if (query.search) {
    const regex = new RegExp(query.search, 'i');
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }

  const [items, total] = await Promise.all([
    User.find(filter).populate('role', 'name slug').sort(sort).skip(skip).limit(limit).lean(),
    User.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const getUserById = async (id) => {
  const user = await User.findById(id).populate('role').lean();
  if (!user) throw new AppError(404, 'User not found');
  return user;
};

const createUser = async (payload, actor, req) => {
  const existing = await User.findOne({ email: payload.email.toLowerCase() });
  if (existing) throw new AppError(409, 'Email is already registered');

  const role = await Role.findById(payload.role);
  if (!role || !role.isActive) throw new AppError(400, 'Invalid or inactive role');

  const passwordHash = await bcrypt.hash(payload.password, 12);

  const user = await User.create({
    name: payload.name,
    email: payload.email.toLowerCase(),
    phone: payload.phone,
    passwordHash,
    role: role._id,
    extraPermissions: payload.extraPermissions || [],
    deniedPermissions: payload.deniedPermissions || [],
    isActive: payload.isActive ?? true,
    createdBy: actor?._id,
  });

  const populated = await User.findById(user._id).populate('role', 'name slug').lean();

  await logAudit({
    userId: actor?._id,
    action: 'USER_CREATED',
    entityType: 'User',
    entityId: user._id,
    newValues: { name: user.name, email: user.email, role: role.slug, isActive: user.isActive },
    req,
  });

  return populated;
};

const updateUser = async (id, payload, actor, req) => {
  const user = await User.findById(id);
  if (!user) throw new AppError(404, 'User not found');

  const prev = {
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isActive: user.isActive,
    extraPermissions: user.extraPermissions,
    deniedPermissions: user.deniedPermissions,
  };

  if (payload.email && payload.email.toLowerCase() !== user.email) {
    const emailTaken = await User.findOne({ email: payload.email.toLowerCase(), _id: { $ne: id } });
    if (emailTaken) throw new AppError(409, 'Email is already in use');
    user.email = payload.email.toLowerCase();
  }

  if (payload.role) {
    const role = await Role.findById(payload.role);
    if (!role || !role.isActive) throw new AppError(400, 'Invalid or inactive role');
    user.role = role._id;
  }

  if (payload.name !== undefined) user.name = payload.name;
  if (payload.phone !== undefined) user.phone = payload.phone;
  if (payload.extraPermissions !== undefined) user.extraPermissions = payload.extraPermissions;
  if (payload.deniedPermissions !== undefined) user.deniedPermissions = payload.deniedPermissions;
  if (payload.isActive !== undefined) user.isActive = payload.isActive;
  user.updatedBy = actor?._id;

  await user.save();
  const populated = await User.findById(user._id).populate('role', 'name slug').lean();

  await logAudit({
    userId: actor?._id,
    action: 'USER_UPDATED',
    entityType: 'User',
    entityId: user._id,
    previousValues: prev,
    newValues: {
      name: populated.name,
      email: populated.email,
      phone: populated.phone,
      role: populated.role?.slug,
      isActive: populated.isActive,
    },
    req,
  });

  return populated;
};

const setUserStatus = async (id, isActive, actor, req) => {
  const user = await User.findById(id);
  if (!user) throw new AppError(404, 'User not found');

  if (String(user._id) === String(actor?._id) && !isActive) {
    throw new AppError(400, 'You cannot deactivate your own active account');
  }

  const prevActive = user.isActive;
  user.isActive = isActive;
  if (!isActive) user.tokenVersion += 1;
  user.updatedBy = actor?._id;
  await user.save();

  await logAudit({
    userId: actor?._id,
    action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
    entityType: 'User',
    entityId: user._id,
    previousValues: { isActive: prevActive },
    newValues: { isActive: user.isActive },
    req,
  });

  return User.findById(user._id).populate('role', 'name slug').lean();
};

module.exports = {
  listUsers,
  getUserById,
  createUser,
  updateUser,
  setUserStatus,
};
