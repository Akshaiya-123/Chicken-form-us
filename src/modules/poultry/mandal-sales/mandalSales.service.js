const MandalSale = require('./mandalSale.model');
const SalesReturn = require('./salesReturn.model');
const Mandal = require('../mandals/mandal.model');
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

const createMandalSale = async (payload, actor, req) => {
  return runInTransaction(async (session) => {
    const mandal = await Mandal.findById(payload.mandal).session(session);
    if (!mandal || mandal.status !== 'Active') {
      throw new AppError(404, 'Active Mandal not found');
    }

    const customer = await Customer.findById(payload.customer).session(session);
    if (!customer || customer.status !== 'Active') {
      throw new AppError(404, 'Active customer not found');
    }

    const isCustomerAssigned = mandal.customers.some((cid) => String(cid) === String(customer._id));
    if (!isCustomerAssigned) {
      throw new AppError(400, `Customer "${customer.name}" is not assigned to Mandal "${mandal.name}"`);
    }

    const paidInput = payload.initialPaidAmount || 0;
    const financials = calculateInvoiceFinancials({
      quantity: payload.quantity,
      rate: payload.rate,
      paidAmount: paidInput,
    });

    const submitNow = payload.submitForVerification !== false;
    const verificationStatus = submitNow ? VERIFICATION_STATUS.PENDING : VERIFICATION_STATUS.DRAFT;
    const invoiceNumber = await nextCode('mandalSale', 'INV-M', session);

    const [sale] = await MandalSale.create(
      [
        {
          invoiceNumber,
          mandal: mandal._id,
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
            saleChannel: 'MANDAL',
            mandalSale: sale._id,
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
          entityType: VERIFICATION_ENTITY_TYPES.MANDAL_SALE,
          entityId: sale._id,
          entryDate: payload.saleDate,
          summary: {
            invoiceNumber,
            mandal: mandal.name,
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
        action: 'MANDAL_SALE_CREATED',
        entityType: 'MandalSale',
        entityId: sale._id,
        newValues: {
          invoiceNumber,
          mandal: mandal.name,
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

const listMandalSales = async (query = {}) => {
  const { page, limit, skip } = parsePagination(query);
  const filter = {
    ...buildDateRangeFilter(query.startDate, query.endDate, 'saleDate'),
  };
  if (query.mandal) filter.mandal = query.mandal;
  if (query.customer) filter.customer = query.customer;
  if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;
  if (query.verificationStatus) filter.verificationStatus = query.verificationStatus;
  if (query.isCancelled !== undefined) filter.isCancelled = query.isCancelled === 'true';

  const [items, total] = await Promise.all([
    MandalSale.find(filter)
      .populate('mandal', 'code name')
      .populate('customer', 'customerCode name contactNumber')
      .populate('submittedBy', 'name email')
      .populate('verifiedBy', 'name email')
      .sort({ saleDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    MandalSale.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const getMandalSaleById = async (id) => {
  const sale = await MandalSale.findById(id)
    .populate('mandal', 'code name district')
    .populate('customer', 'customerCode name contactNumber gstNumber address')
    .populate('submittedBy', 'name email')
    .populate('verifiedBy', 'name email')
    .lean();
  if (!sale) throw new AppError(404, 'Mandal sale invoice not found');

  const [receipts, returns] = await Promise.all([
    Receipt.find({ mandalSale: sale._id }).sort({ receiptDate: -1 }).lean(),
    SalesReturn.find({ mandalSale: sale._id }).sort({ returnDate: -1 }).lean(),
  ]);

  return { ...sale, receipts, returns };
};

const updateDraftMandalSale = async (id, payload, actor, req) => {
  const sale = await MandalSale.findById(id);
  if (!sale) throw new AppError(404, 'Mandal sale not found');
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
    action: 'MANDAL_SALE_UPDATED',
    entityType: 'MandalSale',
    entityId: sale._id,
    previousValues: prev,
    newValues: sale.toObject(),
    req,
  });

  return sale;
};

const cancelMandalSale = async (id, { reason }, actor, req) => {
  return runInTransaction(async (session) => {
    const sale = await MandalSale.findById(id).session(session);
    if (!sale) throw new AppError(404, 'Mandal sale not found');
    if (sale.isCancelled) throw new AppError(400, 'Invoice is already cancelled');

    const prev = sale.toObject();

    if (sale.stockPosted) {
      await postEggStockMovement(
        {
          date: sale.saleDate,
          movementType: STOCK_MOVEMENT_TYPES.SALE_CANCELLATION,
          eggCategory: sale.eggCategory,
          quantityAdded: sale.quantity,
          referenceType: 'MandalSaleCancellation',
          referenceId: sale._id,
          idempotencyKey: `MANDAL_SALE_CANCEL:${sale._id}`,
          userId: actor._id,
          remarks: `Reversal for cancelled Mandal Sale ${sale.invoiceNumber}: ${reason}`,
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
        action: 'MANDAL_SALE_CANCELLED',
        entityType: 'MandalSale',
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

const createMandalSalesReturn = async (payload, actor, req) => {
  return runInTransaction(async (session) => {
    const sale = await MandalSale.findById(payload.mandalSaleId).session(session);
    if (!sale) throw new AppError(404, 'Referenced Mandal sale not found');
    if (sale.isCancelled) throw new AppError(400, 'Cannot record return against a cancelled invoice');
    if (sale.verificationStatus !== VERIFICATION_STATUS.APPROVED) {
      throw new AppError(400, 'Returns can only be recorded against an Approved Mandal sale');
    }

    const existingReturns = await SalesReturn.find({
      mandalSale: sale._id,
      verificationStatus: { $in: [VERIFICATION_STATUS.PENDING, VERIFICATION_STATUS.APPROVED] },
    }).session(session);

    const alreadyReturnedQty = existingReturns.reduce((sum, r) => sum + r.quantity, 0);
    if (alreadyReturnedQty + payload.quantity > sale.quantity) {
      throw new AppError(
        400,
        `Return quantity (${payload.quantity}) plus existing returns (${alreadyReturnedQty}) exceeds sold quantity (${sale.quantity})`
      );
    }

    const returnNumber = await nextCode('salesReturn', 'RET', session);
    const [salesReturn] = await SalesReturn.create(
      [
        {
          returnNumber,
          saleChannel: 'MANDAL',
          mandalSale: sale._id,
          mandal: sale.mandal,
          customer: sale.customer,
          returnDate: payload.returnDate,
          eggCategory: sale.eggCategory,
          quantity: payload.quantity,
          reason: payload.reason,
          verificationStatus: VERIFICATION_STATUS.PENDING,
          stockPosted: false,
          submittedBy: actor._id,
        },
      ],
      { session }
    );

    const verification = await createVerificationEntry(
      {
        entityType: VERIFICATION_ENTITY_TYPES.SALES_RETURN,
        entityId: salesReturn._id,
        entryDate: payload.returnDate,
        summary: {
          returnNumber,
          invoiceNumber: sale.invoiceNumber,
          eggCategory: sale.eggCategory,
          quantity: payload.quantity,
          reason: payload.reason,
        },
        submittedBy: actor._id,
      },
      session
    );

    salesReturn.verificationId = verification._id;
    await salesReturn.save({ session });

    await logAudit(
      {
        userId: actor._id,
        action: 'MANDAL_SALES_RETURN_SUBMITTED',
        entityType: 'SalesReturn',
        entityId: salesReturn._id,
        newValues: {
          returnNumber,
          invoiceNumber: sale.invoiceNumber,
          quantity: payload.quantity,
          verificationId: verification._id,
        },
        req,
      },
      session
    );

    return { salesReturn, verification };
  });
};

const listMandalSalesReturns = async (query = {}) => {
  const { page, limit, skip } = parsePagination(query);
  const filter = {
    saleChannel: 'MANDAL',
    ...buildDateRangeFilter(query.startDate, query.endDate, 'returnDate'),
  };
  if (query.mandal) filter.mandal = query.mandal;
  if (query.customer) filter.customer = query.customer;
  if (query.verificationStatus) filter.verificationStatus = query.verificationStatus;

  const [items, total] = await Promise.all([
    SalesReturn.find(filter)
      .populate('mandalSale', 'invoiceNumber saleDate quantity')
      .populate('mandal', 'code name')
      .populate('customer', 'customerCode name')
      .populate('submittedBy', 'name email')
      .populate('verifiedBy', 'name email')
      .sort({ returnDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    SalesReturn.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

module.exports = {
  createMandalSale,
  listMandalSales,
  getMandalSaleById,
  updateDraftMandalSale,
  cancelMandalSale,
  createMandalSalesReturn,
  listMandalSalesReturns,
};
