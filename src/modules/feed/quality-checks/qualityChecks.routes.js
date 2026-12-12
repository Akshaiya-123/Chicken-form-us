const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./qualityChecks.controller');
const { createQualityCheckSchema, listQualityCheckQuerySchema } = require('./qualityChecks.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermissions(perm(MODULES.FEED_QUALITY, ACTIONS.READ)), validate({ query: listQualityCheckQuerySchema }), controller.getQualityChecks);
router.post('/', requirePermissions(perm(MODULES.FEED_QUALITY, ACTIONS.CREATE)), validate({ body: createQualityCheckSchema }), controller.createQualityCheck);

module.exports = router;
