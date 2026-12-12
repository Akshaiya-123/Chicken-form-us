const Permission = require('../../models/Permission');
const Role = require('../../models/Role');
const { ALL_PERMISSIONS } = require('../../constants/permissions');
const { INITIAL_ROLES } = require('../../constants/roles');
const AppError = require('../../utils/AppError');
const { logAudit } = require('../../services/audit.service');

const syncDefaultPermissionsAndRoles = async () => {
  for (const p of ALL_PERMISSIONS) {
    await Permission.updateOne(
      { key: p.key },
      { $setOnInsert: p },
      { upsert: true }
    );
  }

  for (const r of INITIAL_ROLES) {
    await Role.updateOne(
      { slug: r.slug },
      {
        $setOnInsert: {
          name: r.name,
          slug: r.slug,
          description: r.description,
          isSystem: r.isSystem,
          allowSelfApproval: r.allowSelfApproval,
          permissions: r.permissions,
          isActive: true,
        },
      },
      { upsert: true }
    );
  }

  const [permCount, roleCount] = await Promise.all([
    Permission.countDocuments(),
    Role.countDocuments(),
  ]);

  return { permissionsCount: permCount, rolesCount: roleCount };
};

const listPermissions = async () => Permission.find().sort({ module: 1, action: 1 }).lean();

const listRoles = async (query = {}) => {
  const filter = {};
  if (query.isActive !== undefined) {
    filter.isActive = query.isActive === 'true' || query.isActive === true;
  }
  return Role.find(filter).sort({ name: 1 }).lean();
};

const getRoleById = async (id) => {
  const role = await Role.findById(id).lean();
  if (!role) throw new AppError(404, 'Role not found');
  return role;
};

const createRole = async (payload, actor, req) => {
  const slug = payload.slug
    ? payload.slug.toLowerCase()
    : payload.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  const existing = await Role.findOne({ $or: [{ name: payload.name }, { slug }] });
  if (existing) throw new AppError(409, 'Role with this name or slug already exists');

  const role = await Role.create({
    ...payload,
    slug,
    isSystem: false,
  });

  await logAudit({
    userId: actor?._id,
    action: 'ROLE_CREATED',
    entityType: 'Role',
    entityId: role._id,
    newValues: role.toObject(),
    req,
  });

  return role;
};

const updateRole = async (id, payload, actor, req) => {
  const role = await Role.findById(id);
  if (!role) throw new AppError(404, 'Role not found');

  const prev = role.toObject();
  if (role.isSystem && payload.slug && payload.slug !== role.slug) {
    throw new AppError(400, 'Cannot modify slug of a system role');
  }

  Object.assign(role, payload);
  await role.save();

  await logAudit({
    userId: actor?._id,
    action: 'ROLE_UPDATED',
    entityType: 'Role',
    entityId: role._id,
    previousValues: prev,
    newValues: role.toObject(),
    req,
  });

  return role;
};

const deleteRole = async (id, actor, req) => {
  const role = await Role.findById(id);
  if (!role) throw new AppError(404, 'Role not found');
  if (role.isSystem) throw new AppError(400, 'System roles cannot be deleted');

  const prev = role.toObject();
  role.isActive = false;
  await role.save();

  await logAudit({
    userId: actor?._id,
    action: 'ROLE_DEACTIVATED',
    entityType: 'Role',
    entityId: role._id,
    previousValues: prev,
    newValues: role.toObject(),
    req,
  });

  return role;
};

module.exports = {
  syncDefaultPermissionsAndRoles,
  listPermissions,
  listRoles,
  getRoleById,
  createRole,
  updateRole,
  deleteRole,
};
