const express = require('express');
const authenticate = require('../../middleware/authenticate');
const { requirePermissions } = require('../../middleware/authorize');
const validate = require('../../middleware/validate');
const { ACTIONS, MODULES, perm } = require('../../constants/permissions');
const controller = require('./reports.controller');
const { poultryReportQuerySchema, feedReportQuerySchema } = require('./reports.validation');

const router = express.Router();

router.use(authenticate);

const guardExportIfRequested = (req, res, next) => {
  const format = req.validated?.query?.exportFormat || req.query.exportFormat;
  if (format === 'pdf' || format === 'xlsx') {
    return requirePermissions(perm(MODULES.REPORTS, ACTIONS.EXPORT))(req, res, next);
  }
  return requirePermissions(perm(MODULES.REPORTS, ACTIONS.READ))(req, res, next);
};

router.get(
  '/poultry',
  validate({ query: poultryReportQuerySchema }),
  guardExportIfRequested,
  controller.getPoultryReport
);

router.get(
  '/feed',
  validate({ query: feedReportQuerySchema }),
  guardExportIfRequested,
  controller.getFeedReport
);

router.get(
  '/export',
  requirePermissions(perm(MODULES.REPORTS, ACTIONS.EXPORT)),
  (req, res, next) => {
    if (req.query.domain === 'feed') return controller.getFeedReport(req, res, next);
    return controller.getPoultryReport(req, res, next);
  }
);

module.exports = router;
