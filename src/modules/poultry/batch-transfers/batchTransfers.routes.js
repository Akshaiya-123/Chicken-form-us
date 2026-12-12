const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { objectIdParamSchema, paginationQuerySchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./batchTransfers.controller');
const { splitTransferSchema } = require('./batchTransfers.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermissions(perm(MODULES.BATCH_TRANSFERS, ACTIONS.READ)), validate({ query: paginationQuerySchema }), controller.getTransfers);
router.post('/split', requirePermissions(perm(MODULES.BATCH_TRANSFERS, ACTIONS.CREATE)), validate({ body: splitTransferSchema }), controller.splitAndTransfer);
router.get('/:id', requirePermissions(perm(MODULES.BATCH_TRANSFERS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getTransfer);

module.exports = router;
