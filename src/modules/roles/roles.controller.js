const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../utils/apiResponse');
const rolesService = require('./roles.service');

const getPermissions = asyncHandler(async (_req, res) => {
  const permissions = await rolesService.listPermissions();
  return sendSuccess(res, { message: 'Permissions fetched', data: permissions });
});

const syncDefaults = asyncHandler(async (_req, res) => {
  const summary = await rolesService.syncDefaultPermissionsAndRoles();
  return sendSuccess(res, { message: 'Default roles and permissions synced', data: summary });
});

const getRoles = asyncHandler(async (req, res) => {
  const roles = await rolesService.listRoles(req.query);
  return sendSuccess(res, { message: 'Roles fetched', data: roles });
});

const getRole = asyncHandler(async (req, res) => {
  const role = await rolesService.getRoleById(req.params.id);
  return sendSuccess(res, { message: 'Role fetched', data: role });
});

const createRole = asyncHandler(async (req, res) => {
  const role = await rolesService.createRole(req.body, req.user, req);
  return sendCreated(res, 'Role created', role);
});

const updateRole = asyncHandler(async (req, res) => {
  const role = await rolesService.updateRole(req.params.id, req.body, req.user, req);
  return sendSuccess(res, { message: 'Role updated', data: role });
});

const deleteRole = asyncHandler(async (req, res) => {
  const role = await rolesService.deleteRole(req.params.id, req.user, req);
  return sendSuccess(res, { message: 'Role deactivated', data: role });
});

module.exports = {
  getPermissions,
  syncDefaults,
  getRoles,
  getRole,
  createRole,
  updateRole,
  deleteRole,
};
