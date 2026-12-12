const Receipt = require('./receipt.model');
const MandalSale = require('../mandal-sales/mandalSale.model');
const DirectSale = require('../direct-sales/directSale.model');
const { getCustomerOutstanding } = require('../customers/customers.service');
const { PAYMENT_STATUS, VERIFICATION_STATUS } = require('../../../constants/enums');
const AppError = require('../../../utils/AppError');
const { calculateInvoiceFinancials } = require('../../../utils/salesCalculator');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { buildDateRangeFilter } = require('../../../utils/dateUtils');
const { nextCode } = require('../../../services/sequence.service');
const { runInTransaction } = require('../../../services/transaction.service');
const { logAudit } = require('../../../services/audit.service');

const createReceipt = async (payload, actor, req) => {
  return runInTransaction(async (session) => {
    const isMandal = payload.saleChannel === 'MANDAL';
    const SaleModel = isMandal ? MandalSale : DirectSale;
    const saleId = isMandal ? payload.mandalSale : payload.directSale;

    if (!saleId) {
      throw new AppError(400, `${isMandal ? 'mandalSale' : 'directSale'} invoice ID is required`);
    }

    const invoice = await SaleModel.findById(saleId).session(session);
    if (!invoice) throw new AppError(404, 'Referenced sales invoice not found');
    if (invoice.isCancelled) throw new AppError(400, 'Cannot record receipt against a cancelled invoice');
    if (invoice.verificationStatus !== VERIFICATION_STATUS.APPROVED) {
      throw new AppError(400, 'Receipts can only be recorded against an Approved invoice');
    }

    if (payload.amount > invoice.pendingAmount) {
      throw new AppError(
        400,
        `Receipt amount (${payload.amount}) exceeds pending invoice balance (${invoice.pendingAmount})`
      );
    }

    const nextPaid = Number((invoice.paidAmount + payload.amount).toFixed(2));
    const financials = calculateInvoiceFinancials({
      quantity: invoice.quantity,
      rate: invoice.rate,
      paidAmount: nextPaid,
    });

    invoice.paidAmount = financials.paidAmount;
    invoice.pendingAmount = financials.pendingAmount;
    invoice.paymentStatus = financials.paymentStatus;
    invoice.updatedBy = actor._id;
    await invoice.save({ session });

    const receiptNumber = await nextCode('receipt', 'RCP', session);
    const [receipt] = await Receipt.create(
      [
        {
          receiptNumber,
          saleChannel: payload.saleChannel,
          mandalSale: isMandal ? invoice._id : undefined,
          directSale: !isMandal ? invoice._id : undefined,
          customer: invoice.customer,
          receiptDate: payload.receiptDate,
          amount: payload.amount,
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
        action: 'SALES_RECEIPT_CREATED',
        entityType: 'Receipt',
        entityId: receipt._id,
        newValues: {
          receiptNumber,
          invoiceNumber: invoice.invoiceNumber,
          amount: payload.amount,
          newPendingAmount: invoice.pendingAmount,
          paymentStatus: invoice.paymentStatus,
        },
        req,
      },
      session
    );

    return { receipt, invoice };
  });
};

const listReceipts = async (query = {}) => {
  const { page, limit, skip } = parsePagination(query);
  const filter = {
    ...buildDateRangeFilter(query.startDate, query.endDate, 'receiptDate'),
  };
  if (query.customer) filter.customer = query.customer;
  if (query.saleChannel) filter.saleChannel = query.saleChannel;

  const [items, total] = await Promise.all([
    Receipt.find(filter)
      .populate('customer', 'customerCode name contactNumber')
      .populate('mandalSale', 'invoiceNumber totalAmount pendingAmount')
      .populate('directSale', 'invoiceNumber totalAmount pendingAmount')
      .populate('createdBy', 'name email')
      .sort({ receiptDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Receipt.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const listCreditSales = async (query = {}) => {
  const filter = {
    verificationStatus: VERIFICATION_STATUS.APPROVED,
    isCancelled: false,
    paymentStatus: { $in: [PAYMENT_STATUS.UNPAID, PAYMENT_STATUS.PARTIAL] },
    ...buildDateRangeFilter(query.startDate, query.endDate, 'saleDate'),
  };
  if (query.customer) filter.customer = query.customer;

  const [mandalCreditSales, directCreditSales] = await Promise.all([
    MandalSale.find(filter)
      .populate('mandal', 'code name')
      .populate('customer', 'customerCode name contactNumber')
      .sort({ saleDate: -1 })
      .lean(),
    DirectSale.find(filter)
      .populate('customer', 'customerCode name contactNumber')
      .sort({ saleDate: -1 })
      .lean(),
  ]);

  return {
    mandalCreditSales,
    directCreditSales,
    totalPendingAmount:
      mandalCreditSales.reduce((s, x) => s + x.pendingAmount, 0) +
      directCreditSales.reduce((s, x) => s + x.pendingAmount, 0),
  };
};

module.exports = {
  createReceipt,
  listReceipts,
  listCreditSales,
  getCustomerOutstanding,
};
