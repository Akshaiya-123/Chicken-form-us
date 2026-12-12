const Customer = require('./customer.model');
const MandalSale = require('../mandal-sales/mandalSale.model');
const DirectSale = require('../direct-sales/directSale.model');
const Receipt = require('../receipts/receipt.model');
const { VERIFICATION_STATUS } = require('../../../constants/enums');
const AppError = require('../../../utils/AppError');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { nextCode } = require('../../../services/sequence.service');
const { logAudit } = require('../../../services/audit.service');

const createCustomer = async (payload, actor, req) => {
  const customerCode = payload.customerCode || (await nextCode('customer', 'CUST'));
  const existing = await Customer.findOne({ customerCode });
  if (existing) throw new AppError(409, `Customer code "${customerCode}" already exists`);

  const customer = await Customer.create({
    ...payload,
    customerCode,
    createdBy: actor._id,
  });

  await logAudit({
    userId: actor._id,
    action: 'CUSTOMER_CREATED',
    entityType: 'Customer',
    entityId: customer._id,
    newValues: customer.toObject(),
    req,
  });

  return customer;
};

const listCustomers = async (query = {}) => {
  const { page, limit, skip, sort } = parsePagination(query);
  const filter = {};
  if (query.customerType) filter.customerType = query.customerType;
  if (query.status) filter.status = query.status;
  if (query.search) {
    const regex = new RegExp(query.search, 'i');
    filter.$or = [{ name: regex }, { customerCode: regex }, { contactNumber: regex }, { gstNumber: regex }];
  }

  const [items, total] = await Promise.all([
    Customer.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Customer.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const getCustomerById = async (id) => {
  const customer = await Customer.findById(id).lean();
  if (!customer) throw new AppError(404, 'Customer not found');
  return customer;
};

const updateCustomer = async (id, payload, actor, req) => {
  const customer = await Customer.findById(id);
  if (!customer) throw new AppError(404, 'Customer not found');

  const prev = customer.toObject();
  Object.assign(customer, payload);
  customer.updatedBy = actor._id;
  await customer.save();

  await logAudit({
    userId: actor._id,
    action: 'CUSTOMER_UPDATED',
    entityType: 'Customer',
    entityId: customer._id,
    previousValues: prev,
    newValues: customer.toObject(),
    req,
  });

  return customer;
};

const getCustomerOutstanding = async (customerId) => {
  const customer = await Customer.findById(customerId).lean();
  if (!customer) throw new AppError(404, 'Customer not found');

  const activeSaleFilter = {
    customer: customer._id,
    verificationStatus: VERIFICATION_STATUS.APPROVED,
    isCancelled: false,
  };

  const [mandalAgg, directAgg] = await Promise.all([
    MandalSale.aggregate([
      { $match: activeSaleFilter },
      {
        $group: {
          _id: null,
          totalBilled: { $sum: '$totalAmount' },
          totalPaid: { $sum: '$paidAmount' },
          totalPending: { $sum: '$pendingAmount' },
          invoiceCount: { $sum: 1 },
        },
      },
    ]),
    DirectSale.aggregate([
      { $match: activeSaleFilter },
      {
        $group: {
          _id: null,
          totalBilled: { $sum: '$totalAmount' },
          totalPaid: { $sum: '$paidAmount' },
          totalPending: { $sum: '$pendingAmount' },
          invoiceCount: { $sum: 1 },
        },
      },
    ]),
  ]);

  const m = mandalAgg[0] || { totalBilled: 0, totalPaid: 0, totalPending: 0, invoiceCount: 0 };
  const d = directAgg[0] || { totalBilled: 0, totalPaid: 0, totalPending: 0, invoiceCount: 0 };

  return {
    customerId: customer._id,
    customerCode: customer.customerCode,
    name: customer.name,
    openingBalance: customer.openingBalance || 0,
    mandalSales: m,
    directSales: d,
    totalBilled: m.totalBilled + d.totalBilled,
    totalPaid: m.totalPaid + d.totalPaid,
    totalOutstanding: (customer.openingBalance || 0) + m.totalPending + d.totalPending,
  };
};

const getCustomerSalesHistory = async (customerId) => {
  const [outstanding, mandalSales, directSales, receipts] = await Promise.all([
    getCustomerOutstanding(customerId),
    MandalSale.find({ customer: customerId }).populate('mandal', 'code name').sort({ saleDate: -1 }).lean(),
    DirectSale.find({ customer: customerId }).sort({ saleDate: -1 }).lean(),
    Receipt.find({ customer: customerId, isCancelled: false }).sort({ receiptDate: -1 }).lean(),
  ]);

  return {
    outstanding,
    mandalSales,
    directSales,
    receipts,
  };
};

module.exports = {
  createCustomer,
  listCustomers,
  getCustomerById,
  updateCustomer,
  getCustomerOutstanding,
  getCustomerSalesHistory,
};
