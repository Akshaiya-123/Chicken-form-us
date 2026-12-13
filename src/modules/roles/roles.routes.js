const express = require('express');
const authenticate = require('../../middleware/authenticate');
const { requirePermissions } = require('../../middleware/authorize');
const validate = require('../../middleware/validate');
const { objectIdParamSchema } = require('../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../constants/permissions');
const controller = require('./roles.controller');
const { createRoleSchema, updateRoleSchema } = require('./roles.validation');

const router = express.Router();

router.use(authenticate);

router.get('/permissions', requirePermissions(perm(MODULES.ROLES, ACTIONS.READ)), controller.getPermissions);
router.post('/sync-defaults', requirePermissions(perm(MODULES.ROLES, ACTIONS.UPDATE)), controller.syncDefaults);

router.get('/', requirePermissions(perm(MODULES.ROLES, ACTIONS.READ)), controller.getRoles);
router.post('/', requirePermissions(perm(MODULES.ROLES, ACTIONS.CREATE)), validate({ body: createRoleSchema }), controller.createRole);
router.get('/:id', requirePermissions(perm(MODULES.ROLES, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getRole);
router.patch('/:id', requirePermissions(perm(MODULES.ROLES, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateRoleSchema }), controller.updateRole);
router.put('/:id', requirePermissions(perm(MODULES.ROLES, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateRoleSchema }), controller.updateRole);
router.put('/:id/permissions', requirePermissions(perm(MODULES.ROLES, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: updateRoleSchema }), controller.updateRole);
router.delete('/:id', requirePermissions(perm(MODULES.ROLES, ACTIONS.DELETE)), validate({ params: objectIdParamSchema }), controller.deleteRole);

module.exports = router;
