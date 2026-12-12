const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../../utils/apiResponse');
const usersService = require('./users.service');

const getUsers = asyncHandler(async (req, res) => {
  const result = await usersService.listUsers(req.validated?.query || req.query);
  return sendSuccess(res, { message: 'Users fetched', data: result.items, meta: result.meta });
});

const getUser = asyncHandler(async (req, res) => {
  const user = await usersService.getUserById(req.params.id);
  return sendSuccess(res, { message: 'User fetched', data: user });
});

const createUser = asyncHandler(async (req, res) => {
  const user = await usersService.createUser(req.body, req.user, req);
  return sendCreated(res, 'User created', user);
});

const updateUser = asyncHandler(async (req, res) => {
  const user = await usersService.updateUser(req.params.id, req.body, req.user, req);
  return sendSuccess(res, { message: 'User updated', data: user });
});

const updateUserStatus = asyncHandler(async (req, res) => {
  const user = await usersService.setUserStatus(req.params.id, req.body.isActive, req.user, req);
  return sendSuccess(res, { message: 'User status updated', data: user });
});

const deleteUser = asyncHandler(async (req, res) => {
  const user = await usersService.setUserStatus(req.params.id, false, req.user, req);
  return sendSuccess(res, { message: 'User deactivated', data: user });
});

module.exports = {
  getUsers,
  getUser,
  createUser,
  updateUser,
  updateUserStatus,
  deleteUser,
};
