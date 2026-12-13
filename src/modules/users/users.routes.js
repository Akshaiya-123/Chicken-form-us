const express = require('express');
const authenticate = require('../../middleware/authenticate');
const { requirePermissions } = require('../../middleware/authorize');
const validate = require('../../middleware/validate');
const { objectIdParamSchema } = require('../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../constants/permissions');
const controller = require('./users.controller');
const {
  listUsersQuerySchema,
  createUserSchema,
  updateUserSchema,
  updateStatusSchema,
} = require('./users.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermissions(perm(MODULES.USERS, ACTIONS.READ)), validate({ query: listUsersQuerySchema }), controller.getUsers);
router.post('/', requirePermissions(perm(MODULES.USERS, ACTIONS.CREATE)), validate({ body: createUserSchema }), controller.createUser);
router.get('/:id', requirePermissions(perm(MODULES.USERS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getUser);
router.patch('/:id', requirePermissions(perm(MODULES.USERS, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateUserSchema }), controller.updateUser);
router.put('/:id', requirePermissions(perm(MODULES.USERS, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateUserSchema }), controller.updateUser);
router.patch('/:id/status', requirePermissions(perm(MODULES.USERS, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateStatusSchema }), controller.updateUserStatus);
router.delete('/:id', requirePermissions(perm(MODULES.USERS, ACTIONS.DELETE)), validate({ params: objectIdParamSchema }), controller.deleteUser);

module.exports = router;
