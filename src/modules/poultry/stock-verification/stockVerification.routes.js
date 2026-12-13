const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { objectIdParamSchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./stockVerification.controller');
const {
  submitVerificationSchema,
  approveVerificationSchema,
  rejectVerificationSchema,
  resubmitVerificationSchema,
  listVerificationQuerySchema,
} = require('./stockVerification.validation');

const router = express.Router();

router.use(authenticate);

router.post('/submit', requirePermissions(perm(MODULES.STOCK_VERIFICATION, ACTIONS.CREATE)), validate({ body: submitVerificationSchema }), controller.submitEntry);
router.get('/', requirePermissions(perm(MODULES.STOCK_VERIFICATION, ACTIONS.READ)), validate({ query: listVerificationQuerySchema }), controller.getHistory);
router.get('/pending', requirePermissions(perm(MODULES.STOCK_VERIFICATION, ACTIONS.READ)), validate({ query: listVerificationQuerySchema }), controller.getPending);
router.get('/history', requirePermissions(perm(MODULES.STOCK_VERIFICATION, ACTIONS.READ)), validate({ query: listVerificationQuerySchema }), controller.getHistory);
router.get('/:id', requirePermissions(perm(MODULES.STOCK_VERIFICATION, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getDetails);
router.post('/:id/approve', requirePermissions(perm(MODULES.STOCK_VERIFICATION, ACTIONS.APPROVE)), validate({ params: objectIdParamSchema, body: approveVerificationSchema }), controller.approveEntry);
router.post('/:id/reject', requirePermissions(perm(MODULES.STOCK_VERIFICATION, ACTIONS.REJECT)), validate({ params: objectIdParamSchema, body: rejectVerificationSchema }), controller.rejectEntry);
router.post('/:id/resubmit', requirePermissions(perm(MODULES.STOCK_VERIFICATION, ACTIONS.UPDATE)), validate({ params: objectIdParamSchema, body: resubmitVerificationSchema }), controller.resubmitEntry);

module.exports = router;
