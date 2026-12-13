const express = require('express');
const authenticate = require('../../../middleware/authenticate');
const { requirePermissions } = require('../../../middleware/authorize');
const { ACTIONS, MODULES, perm } = require('../../../constants/permissions');
const controller = require('./feedStock.controller');

const router = express.Router();

router.use(authenticate);

router.get('/', requirePermissions(perm(MODULES.FEED_STOCK, ACTIONS.READ)), controller.getStock);
router.get('/ledger', requirePermissions(perm(MODULES.FEED_STOCK, ACTIONS.READ)), controller.getLedger);
router.get('/movements', requirePermissions(perm(MODULES.FEED_STOCK, ACTIONS.READ)), controller.getLedger);

module.exports = router;
