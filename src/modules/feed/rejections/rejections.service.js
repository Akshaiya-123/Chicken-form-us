const PurchaseRejection = require('./purchaseRejection.model');
const Purchase = require('../purchases/purchase.model');
const { postAcceptedPurchaseStockAndFinalize } = require('../purchases/purchases.service');
const { calculateRebatePayable } = require('../feed.calculator');
const {
  PURCHASE_STATUS,
  PAYMENT_STATUS,
  REJECTION_DECISION,
} = require('../../../constants/enums');
const AppError = require('../../../utils/AppError');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { runInTransaction } = require('../../../services/transaction.service');
const { logAudit } = require('../../../services/audit.service');

const listRejections = async (query = {}) => {
  const { page, limit, skip } = parsePagination(query);
  const filter = {};
  if (query.decision) filter.decision = query.decision;
  if (query.supplier) filter.supplier = query.supplier;

  const [items, total] = await Promise.all([
    PurchaseRejection.find(filter)
      .populate('purchase', 'purchaseNumber purchaseDate status originalAmount')
      .populate('supplier', 'supplierCode name')
      .populate('qualityCheck', 'checkNumber inspectionNotes inspectionDate')
      .populate('decidedBy', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    PurchaseRejection.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const getRejectionById = async (id) => {
  const doc = await PurchaseRejection.findById(id)
    .populate('purchase')
    .populate('supplier', 'supplierCode name contactNumber')
    .populate('qualityCheck')
    .populate('decidedBy', 'name email')
    .lean();
  if (!doc) throw new AppError(404, 'Purchase rejection record not found');
  return doc;
};

const decideRejection = async (id, payload, actor, req) => {
  return runInTransaction(async (session) => {
    const rejection = await PurchaseRejection.findById(id).session(session);
    if (!rejection) throw new AppError(404, 'Purchase rejection record not found');

    if (rejection.decision !== REJECTION_DECISION.PENDING) {
      throw new AppError(
        400,
        `Rejection "${rejection.rejectionNumber}" already decided as "${rejection.decision}"`
      );
    }

    const purchase = await Purchase.findById(rejection.purchase).session(session);
    if (!purchase) throw new AppError(404, 'Associated purchase not found');

    const now = new Date();

    if (payload.decision === REJECTION_DECISION.RETURN_TO_SUPPLIER) {
      rejection.decision = REJECTION_DECISION.RETURN_TO_SUPPLIER;
      rejection.negotiatedRebate = 0;
      rejection.finalPayableAmount = 0;
      rejection.negotiationRemarks = payload.negotiationRemarks;
      rejection.decidedBy = actor._id;
      rejection.decidedAt = now;
      rejection.history.push({
        decision: REJECTION_DECISION.RETURN_TO_SUPPLIER,
        rebateAmount: 0,
        finalPayableAmount: 0,
        remarks: payload.negotiationRemarks,
        actor: actor._id,
        timestamp: now,
      });
      await rejection.save({ session });

      purchase.status = PURCHASE_STATUS.RETURNED;
      purchase.rebateAmount = 0;
      purchase.finalPayableAmount = 0;
      purchase.pendingAmount = 0;
      purchase.paymentStatus = PAYMENT_STATUS.CANCELLED;
      purchase.stockPosted = false;
      purchase.updatedBy = actor._id;
      await purchase.save({ session });

      await logAudit(
        {
          userId: actor._id,
          action: 'PURCHASE_RETURNED_TO_SUPPLIER',
          entityType: 'PurchaseRejection',
          entityId: rejection._id,
          newValues: {
            rejectionNumber: rejection.rejectionNumber,
            purchaseNumber: purchase.purchaseNumber,
            decision: REJECTION_DECISION.RETURN_TO_SUPPLIER,
            stockPosted: false,
          },
          remarks: payload.negotiationRemarks,
          req,
        },
        session
      );

      return { rejection, purchase };
    }

    if (payload.decision === REJECTION_DECISION.ACCEPT_WITH_REBATE) {
      const { originalAmount, negotiatedRebate, finalPayableAmount } = calculateRebatePayable({
        originalAmount: rejection.originalAmount,
        negotiatedRebate: payload.negotiatedRebate || 0,
      });

      rejection.decision = REJECTION_DECISION.ACCEPT_WITH_REBATE;
      rejection.negotiatedRebate = negotiatedRebate;
      rejection.finalPayableAmount = finalPayableAmount;
      rejection.negotiationRemarks = payload.negotiationRemarks;
      rejection.decidedBy = actor._id;
      rejection.decidedAt = now;
      rejection.history.push({
        decision: REJECTION_DECISION.ACCEPT_WITH_REBATE,
        rebateAmount: negotiatedRebate,
        finalPayableAmount,
        remarks: payload.negotiationRemarks,
        actor: actor._id,
        timestamp: now,
      });
      await rejection.save({ session });

      purchase.rebateAmount = negotiatedRebate;
      purchase.finalPayableAmount = finalPayableAmount;
      await postAcceptedPurchaseStockAndFinalize(purchase, actor, req, session);

      await logAudit(
        {
          userId: actor._id,
          action: 'PURCHASE_REBATE_NEGOTIATED_AND_ACCEPTED',
          entityType: 'PurchaseRejection',
          entityId: rejection._id,
          newValues: {
            rejectionNumber: rejection.rejectionNumber,
            purchaseNumber: purchase.purchaseNumber,
            originalAmount,
            negotiatedRebate,
            finalPayableAmount,
          },
          remarks: payload.negotiationRemarks,
          req,
        },
        session
      );

      return { rejection, purchase };
    }

    throw new AppError(400, `Invalid rejection decision: ${payload.decision}`);
  });
};

module.exports = {
  listRejections,
  getRejectionById,
  decideRejection,
};
