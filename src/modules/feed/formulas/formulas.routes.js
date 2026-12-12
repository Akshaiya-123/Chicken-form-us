const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const validate = require('../../../middleware/validate');
const { objectIdParamSchema } = require('../../../validators/common');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./formulas.controller');
const { createFormulaSchema, listFormulaQuerySchema } = require('./formulas.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermissions(perm(MODULES.FEED_FORMULAS, ACTIONS.READ)), validate({ query: listFormulaQuerySchema }), controller.getFormulas);
router.post('/', requirePermissions(perm(MODULES.FEED_FORMULAS, ACTIONS.CREATE)), validate({ body: createFormulaSchema }), controller.createFormula);
router.get('/:id', requirePermissions(perm(MODULES.FEED_FORMULAS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getFormula);
router.get('/:id/prefill', requirePermissions(perm(MODULES.FEED_FORMULAS, ACTIONS.READ)), validate({ params: objectIdParamSchema }), controller.getPrefill);

module.exports = router;
