const express = require('express');
const authenticate = require('../../middleware/authenticate');
const { requirePermissions } = require('../../middleware/authorize');
const validate = require('../../middleware/validate');
const { paginationQuerySchema } = require('../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../constants/permissions');
const controller = require('./dashboard.controller');

const router = express.Router();

router.use(authenticate);

router.get('/poultry', requirePermissions(perm(MODULES.DASHBOARD, ACTIONS.READ)), validate({ query: paginationQuerySchema }), controller.getPoultry);
router.get('/feed', requirePermissions(perm(MODULES.DASHBOARD, ACTIONS.READ)), validate({ query: paginationQuerySchema }), controller.getFeed);

module.exports = router;
