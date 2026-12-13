const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { objectIdParamSchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./rejections.controller');
const { decideRejectionSchema, listRejectionQuerySchema } = require('./rejections.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermissions(perm(MODULES.FEED_REJECTIONS, ACTIONS.READ)), validate({ query: listRejectionQuerySchema }), controller.getRejections);
router.get('/:id', requirePermissions(perm(MODULES.FEED_REJECTIONS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getRejection);
router.post('/:id/decide', requirePermissions(perm(MODULES.FEED_REJECTIONS, ACTIONS.APPROVE)), validate({ params: objectIdParamSchema, body: decideRejectionSchema }), controller.decideRejection);
router.post('/:id/resolve', requirePermissions(perm(MODULES.FEED_REJECTIONS, ACTIONS.APPROVE)), validate({ params: objectIdParamSchema, body: decideRejectionSchema }), controller.decideRejection);

module.exports = router;
