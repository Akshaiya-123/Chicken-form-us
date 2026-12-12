const express = require('express');
const authenticate = require('../../middleware/authenticate');
const { requirePermissions } = require('../../middleware/authorize');
const AuditLog = require('../../models/AuditLog');
const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/apiResponse');
const { parsePagination, buildPaginationMeta } = require('../../utils/pagination');
const { buildDateRangeFilter } = require('../../utils/dateUtils');
const { ACTIONS, MODULES, perm } = require('../../constants/permissions');

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  requirePermissions(perm(MODULES.AUDIT, ACTIONS.READ)),
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = parsePagination(req.query);
    const filter = {
      ...buildDateRangeFilter(req.query.startDate, req.query.endDate, 'timestamp'),
    };
    if (req.query.entityType) filter.entityType = req.query.entityType;
    if (req.query.action) filter.action = req.query.action;
    if (req.query.userId) filter.userId = req.query.userId;

    const [items, total] = await Promise.all([
      AuditLog.find(filter)
        .populate('userId', 'name email')
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    return sendSuccess(res, {
      message: 'Audit logs fetched',
      data: items,
      meta: buildPaginationMeta({ total, page, limit }),
    });
  })
);

module.exports = router;
