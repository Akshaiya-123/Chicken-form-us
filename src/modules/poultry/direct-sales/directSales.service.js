const DirectSale = require('./directSale.model');
const Customer = require('../customers/customer.model');
const Receipt = require('../receipts/receipt.model');
const { createVerificationEntry } = require('../stock-verification/stockVerification.service');
const { postEggStockMovement } = require('../egg-stock/eggStock.service');
const {
  VERIFICATION_ENTITY_TYPES,
  VERIFICATION_STATUS,
  PAYMENT_STATUS,
  STOCK_MOVEMENT_TYPES,
} = require('../../../constants/enums');
const AppError = require('../../../utils/AppError');
const { calculateInvoiceFinancials } = require('../../../utils/salesCalculator');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { buildDateRangeFilter } = require('../../../utils/dateUtils');
const { nextCode } = require('../../../services/sequence.service');
const { runInTransaction } = require('../../../services/transaction.service');
const { logAudit } = require('../../../services/audit.service');

const createDirectSale = async (payload, actor, req) => {
  return runInTransaction(async (session) => {
    const customer = await Customer.findById(payload.customer).session(session);
    if (!customer || customer.status !== 'Active') {
      throw new AppError(404, 'Active customer not found');
    }

    if (customer.customerType === 'Mandal') {
      throw new AppError(
        400,
        `Customer "${customer.name}" is configured as Mandal-only and cannot be billed under Direct Sales`
      );
    }

    const financials = calculateInvoiceFinancials({
      quantity: payload.quantity,
      rate: payload.rate,
      paidAmount: payload.initialPaidAmount || 0,
    });

    const submitNow = payload.submitForVerification !== false;
    const verificationStatus = submitNow ? VERIFICATION_STATUS.PENDING : VERIFICATION_STATUS.DRAFT;
    const invoiceNumber = await nextCode('directSale', 'INV-D', session);

    const [sale] = await DirectSale.create(
      [
        {
          invoiceNumber,
          customer: customer._id,
          saleDate: payload.saleDate,
          eggCategory: payload.eggCategory,
          quantity: payload.quantity,
          rate: payload.rate,
          totalAmount: financials.totalAmount,
          paidAmount: financials.paidAmount,
          pendingAmount: financials.pendingAmount,
          paymentStatus: financials.paymentStatus,
          verificationStatus,
          stockPosted: false,
          notes: payload.notes,
          submittedBy: actor._id,
        },
      ],
      { session }
    );

    let receipt = null;
    if (financials.paidAmount > 0) {
      const receiptNumber = await nextCode('receipt', 'RCP', session);
      [receipt] = await Receipt.create(
        [
          {
            receiptNumber,
            saleChannel: 'DIRECT',
            directSale: sale._id,
            customer: customer._id,
            receiptDate: payload.saleDate,
            amount: financials.paidAmount,
            paymentMethod: payload.paymentMethod || 'Cash',
            referenceNumber: payload.paymentReference,
            notes: `Initial receipt for ${invoiceNumber}`,
            createdBy: actor._id,
          },
        ],
        { session }
      );
    }

    let verification = null;
    if (submitNow) {
      verification = await createVerificationEntry(
        {
          entityType: VERIFICATION_ENTITY_TYPES.DIRECT_SALE,
          entityId: sale._id,
          entryDate: payload.saleDate,
          summary: {
            invoiceNumber,
            customer: customer.name,
            eggCategory: payload.eggCategory,
            quantity: payload.quantity,
            totalAmount: financials.totalAmount,
          },
          submittedBy: actor._id,
        },
        session
      );
      sale.verificationId = verification._id;
      await sale.save({ session });
    }

    await logAudit(
      {
        userId: actor._id,
        action: 'DIRECT_SALE_CREATED',
        entityType: 'DirectSale',
        entityId: sale._id,
        newValues: {
          invoiceNumber,
          customer: customer.name,
          quantity: sale.quantity,
          totalAmount: sale.totalAmount,
          verificationStatus,
        },
        req,
      },
      session
    );

    return { sale, receipt, verification };
  });
};

const listDirectSales = async (query = {}) => {
  const { page, limit, skip } = parsePagination(query);
  const filter = {
    ...buildDateRangeFilter(query.startDate, query.endDate, 'saleDate'),
  };
  if (query.customer) filter.customer = query.customer;
  if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;
  if (query.verificationStatus) filter.verificationStatus = query.verificationStatus;
  if (query.isCancelled !== undefined) filter.isCancelled = query.isCancelled === 'true';

  const [items, total] = await Promise.all([
    DirectSale.find(filter)
      .populate('customer', 'customerCode name contactNumber')
      .populate('submittedBy', 'name email')
      .populate('verifiedBy', 'name email')
      .sort({ saleDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    DirectSale.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const getDirectSaleById = async (id) => {
  const sale = await DirectSale.findById(id)
    .populate('customer', 'customerCode name contactNumber gstNumber address')
    .populate('submittedBy', 'name email')
    .populate('verifiedBy', 'name email')
    .lean();
  if (!sale) throw new AppError(404, 'Direct sale invoice not found');

  const receipts = await Receipt.find({ directSale: sale._id }).sort({ receiptDate: -1 }).lean();
  return { ...sale, receipts };
};

const updateDraftDirectSale = async (id, payload, actor, req) => {
  const sale = await DirectSale.findById(id);
  if (!sale) throw new AppError(404, 'Direct sale not found');
  if (sale.isCancelled) throw new AppError(400, 'Cancelled bill cannot be modified');
  if (
    sale.verificationStatus !== VERIFICATION_STATUS.DRAFT &&
    sale.verificationStatus !== VERIFICATION_STATUS.REJECTED &&
    sale.verificationStatus !== VERIFICATION_STATUS.CORRECTION_REQUIRED
  ) {
    throw new AppError(400, 'Only Draft, Rejected, or Correction Required bills can be updated');
  }

  const prev = sale.toObject();
  if (payload.saleDate !== undefined) sale.saleDate = payload.saleDate;
  if (payload.eggCategory !== undefined) sale.eggCategory = payload.eggCategory;
  if (payload.quantity !== undefined) sale.quantity = payload.quantity;
  if (payload.rate !== undefined) sale.rate = payload.rate;
  if (payload.notes !== undefined) sale.notes = payload.notes;

  const financials = calculateInvoiceFinancials({
    quantity: sale.quantity,
    rate: sale.rate,
    paidAmount: sale.paidAmount,
  });

  sale.totalAmount = financials.totalAmount;
  sale.pendingAmount = financials.pendingAmount;
  sale.paymentStatus = financials.paymentStatus;
  sale.updatedBy = actor._id;
  await sale.save();

  await logAudit({
    userId: actor._id,
    action: 'DIRECT_SALE_UPDATED',
    entityType: 'DirectSale',
    entityId: sale._id,
    previousValues: prev,
    newValues: sale.toObject(),
    req,
  });

  return sale;
};

const cancelDirectSale = async (id, { reason }, actor, req) => {
  return runInTransaction(async (session) => {
    const sale = await DirectSale.findById(id).session(session);
    if (!sale) throw new AppError(404, 'Direct sale not found');
    if (sale.isCancelled) throw new AppError(400, 'Invoice is already cancelled');

    const prev = sale.toObject();

    if (sale.stockPosted) {
      await postEggStockMovement(
        {
          date: sale.saleDate,
          movementType: STOCK_MOVEMENT_TYPES.SALE_CANCELLATION,
          eggCategory: sale.eggCategory,
          quantityAdded: sale.quantity,
          referenceType: 'DirectSaleCancellation',
          referenceId: sale._id,
          idempotencyKey: `DIRECT_SALE_CANCEL:${sale._id}`,
          userId: actor._id,
          remarks: `Reversal for cancelled Direct Sale ${sale.invoiceNumber}: ${reason}`,
        },
        session
      );
    }

    sale.isCancelled = true;
    sale.paymentStatus = PAYMENT_STATUS.CANCELLED;
    sale.cancellationReason = reason;
    sale.cancelledBy = actor._id;
    sale.cancelledAt = new Date();
    sale.updatedBy = actor._id;
    await sale.save({ session });

    await logAudit(
      {
        userId: actor._id,
        action: 'DIRECT_SALE_CANCELLED',
        entityType: 'DirectSale',
        entityId: sale._id,
        previousValues: prev,
        newValues: { isCancelled: true, reason, stockReversed: sale.stockPosted },
        remarks: reason,
        req,
      },
      session
    );

    return sale;
  });
};

module.exports = {
  createDirectSale,
  listDirectSales,
  getDirectSaleById,
  updateDraftDirectSale,
  cancelDirectSale,
};
