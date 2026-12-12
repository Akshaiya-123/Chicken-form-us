const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { objectIdParamSchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./weighments.controller');
const { createWeighmentSchema, listWeighmentQuerySchema } = require('./weighments.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermissions(perm(MODULES.FEED_WEIGHMENTS, ACTIONS.READ)), validate({ query: listWeighmentQuerySchema }), controller.getWeighments);
router.post('/', requirePermissions(perm(MODULES.FEED_WEIGHMENTS, ACTIONS.CREATE)), validate({ body: createWeighmentSchema }), controller.createWeighment);
router.get('/:id', requirePermissions(perm(MODULES.FEED_WEIGHMENTS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getWeighment);

module.exports = router;
