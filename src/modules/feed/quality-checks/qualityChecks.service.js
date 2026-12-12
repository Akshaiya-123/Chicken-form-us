const QualityCheck = require('./qualityCheck.model');
const Purchase = require('../purchases/purchase.model');
const PurchaseRejection = require('../rejections/purchaseRejection.model');
const { PURCHASE_STATUS, QUALITY_STATUS, REJECTION_DECISION } = require('../../../constants/enums');
const AppError = require('../../../utils/AppError');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { buildDateRangeFilter } = require('../../../utils/dateUtils');
const { nextCode } = require('../../../services/sequence.service');
const { runInTransaction } = require('../../../services/transaction.service');
const { logAudit } = require('../../../services/audit.service');

const performQualityCheck = async (payload, actor, req) => {
  return runInTransaction(async (session) => {
    const purchase = await Purchase.findById(payload.purchase).session(session);
    if (!purchase) throw new AppError(404, 'Purchase not found');

    if (!purchase.weighment) {
      throw new AppError(400, 'Weighment must be completed before quality inspection');
    }

    const existingCheck = await QualityCheck.findOne({ purchase: purchase._id }).session(session);
    if (existingCheck) {
      throw new AppError(409, 'Quality check has already been recorded for this purchase');
    }

    const checkNumber = await nextCode('qualityCheck', 'QC', session);
    const [qualityCheck] = await QualityCheck.create(
      [
        {
          checkNumber,
          purchase: purchase._id,
          weighment: purchase.weighment,
          qualityStatus: payload.qualityStatus,
          inspectionNotes: payload.inspectionNotes,
          inspector: actor._id,
          inspectionDate: payload.inspectionDate || new Date(),
        },
      ],
      { session }
    );

    purchase.qualityCheck = qualityCheck._id;
    purchase.qualityStatus = payload.qualityStatus;

    let rejection = null;
    if (payload.qualityStatus === QUALITY_STATUS.APPROVED) {
      purchase.status = PURCHASE_STATUS.QUALITY_PASSED;
    } else {
      purchase.status = PURCHASE_STATUS.REJECTED;
      const rejectionNumber = await nextCode('purchaseRejection', 'REJ', session);
      [rejection] = await PurchaseRejection.create(
        [
          {
            rejectionNumber,
            purchase: purchase._id,
            supplier: purchase.supplier,
            qualityCheck: qualityCheck._id,
            originalAmount: purchase.originalAmount,
            decision: REJECTION_DECISION.PENDING,
            negotiatedRebate: 0,
            finalPayableAmount: purchase.originalAmount,
            history: [
              {
                decision: REJECTION_DECISION.PENDING,
                rebateAmount: 0,
                finalPayableAmount: purchase.originalAmount,
                remarks: payload.inspectionNotes || 'Moved to rejection management after quality failure',
                actor: actor._id,
                timestamp: new Date(),
              },
            ],
          },
        ],
        { session }
      );
      purchase.rejection = rejection._id;
    }

    purchase.updatedBy = actor._id;
    await purchase.save({ session });

    await logAudit(
      {
        userId: actor._id,
        action:
          payload.qualityStatus === QUALITY_STATUS.APPROVED
            ? 'PURCHASE_QUALITY_APPROVED'
            : 'PURCHASE_QUALITY_REJECTED',
        entityType: 'QualityCheck',
        entityId: qualityCheck._id,
        newValues: {
          checkNumber,
          purchaseNumber: purchase.purchaseNumber,
          qualityStatus: payload.qualityStatus,
          rejectionId: rejection?._id,
        },
        remarks: payload.inspectionNotes,
        req,
      },
      session
    );

    return { qualityCheck, purchase, rejection };
  });
};

const listQualityChecks = async (query = {}) => {
  const { page, limit, skip } = parsePagination(query);
  const filter = {
    ...buildDateRangeFilter(query.startDate, query.endDate, 'inspectionDate'),
  };
  if (query.qualityStatus) filter.qualityStatus = query.qualityStatus;

  const [items, total] = await Promise.all([
    QualityCheck.find(filter)
      .populate('purchase', 'purchaseNumber status originalAmount')
      .populate('weighment', 'weighmentNumber netWeight')
      .populate('inspector', 'name email')
      .sort({ inspectionDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    QualityCheck.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

module.exports = {
  performQualityCheck,
  listQualityChecks,
};
