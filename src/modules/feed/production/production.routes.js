const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { objectIdParamSchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./production.controller');
const {
  previewProductionSchema,
  createProductionSchema,
  listProductionQuerySchema,
} = require('./production.validation');

const router = express.Router();

router.use(authenticate);

router.post('/preview', requirePermissions(perm(MODULES.FEED_PRODUCTION, ACTIONS.READ)), validate({ body: previewProductionSchema }), controller.preview);
router.get('/', requirePermissions(perm(MODULES.FEED_PRODUCTION, ACTIONS.READ)), validate({ query: listProductionQuerySchema }), controller.getProductions);
router.post('/', requirePermissions(perm(MODULES.FEED_PRODUCTION, ACTIONS.CREATE)), validate({ body: createProductionSchema }), controller.produce);
router.get('/:id', requirePermissions(perm(MODULES.FEED_PRODUCTION, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getProduction);

module.exports = router;
