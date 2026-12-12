const SupplierPayment = require('./supplierPayment.model');
const Purchase = require('../purchases/purchase.model');
const { PURCHASE_STATUS, PAYMENT_STATUS } = require('../../../constants/enums');
const AppError = require('../../../utils/AppError');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { buildDateRangeFilter } = require('../../../utils/dateUtils');
const { nextCode } = require('../../../services/sequence.service');
const { runInTransaction } = require('../../../services/transaction.service');
const { logAudit } = require('../../../services/audit.service');

const createSupplierPayment = async (payload, actor, req) => {
  return runInTransaction(async (session) => {
    const purchase = await Purchase.findById(payload.purchase).session(session);
    if (!purchase) throw new AppError(404, 'Purchase not found');

    if (purchase.status !== PURCHASE_STATUS.FINALIZED) {
      throw new AppError(
        400,
        `Payments can only be made against Finalized purchases. Current status: "${purchase.status}"`
      );
    }

    if (payload.paidAmount > purchase.pendingAmount) {
      throw new AppError(
        400,
        `Payment amount (${payload.paidAmount}) exceeds pending payable balance (${purchase.pendingAmount})`
      );
    }

    const nextPaid = Number((purchase.paidAmount + payload.paidAmount).toFixed(2));
    const nextPending = Number((purchase.finalPayableAmount - nextPaid).toFixed(2));

    purchase.paidAmount = nextPaid;
    purchase.pendingAmount = nextPending;
    purchase.paymentStatus =
      nextPending === 0 ? PAYMENT_STATUS.PAID : PAYMENT_STATUS.PARTIAL;
    purchase.updatedBy = actor._id;
    await purchase.save({ session });

    const paymentNumber = await nextCode('supplierPayment', 'SPY', session);
    const [payment] = await SupplierPayment.create(
      [
        {
          paymentNumber,
          supplier: purchase.supplier,
          purchase: purchase._id,
          paymentDate: payload.paymentDate,
          paidAmount: payload.paidAmount,
          paymentMethod: payload.paymentMethod,
          referenceNumber: payload.referenceNumber,
          notes: payload.notes,
          createdBy: actor._id,
        },
      ],
      { session }
    );

    await logAudit(
      {
        userId: actor._id,
        action: 'SUPPLIER_PAYMENT_RECORDED',
        entityType: 'SupplierPayment',
        entityId: payment._id,
        newValues: {
          paymentNumber,
          purchaseNumber: purchase.purchaseNumber,
          paidAmount: payload.paidAmount,
          remainingPendingAmount: nextPending,
          paymentStatus: purchase.paymentStatus,
        },
        req,
      },
      session
    );

    return { payment, purchase };
  });
};

const listSupplierPayments = async (query = {}) => {
  const { page, limit, skip } = parsePagination(query);
  const filter = {
    ...buildDateRangeFilter(query.startDate, query.endDate, 'paymentDate'),
  };
  if (query.supplier) filter.supplier = query.supplier;
  if (query.purchase) filter.purchase = query.purchase;

  const [items, total] = await Promise.all([
    SupplierPayment.find(filter)
      .populate('supplier', 'supplierCode name')
      .populate('purchase', 'purchaseNumber finalPayableAmount pendingAmount')
      .populate('createdBy', 'name email')
      .sort({ paymentDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    SupplierPayment.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

module.exports = {
  createSupplierPayment,
  listSupplierPayments,
};
