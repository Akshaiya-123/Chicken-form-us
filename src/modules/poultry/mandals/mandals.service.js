const Mandal = require('./mandal.model');
const Customer = require('../customers/customer.model');
const MandalSale = require('../mandal-sales/mandalSale.model');
const { VERIFICATION_STATUS } = require('../../../constants/enums');
const AppError = require('../../../utils/AppError');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { buildDateRangeFilter } = require('../../../utils/dateUtils');
const { logAudit } = require('../../../services/audit.service');

const createMandal = async (payload, actor, req) => {
  const existing = await Mandal.findOne({
    $or: [{ code: payload.code.toUpperCase() }, { name: payload.name }],
  });
  if (existing) throw new AppError(409, 'Mandal with this code or name already exists');

  const mandal = await Mandal.create({
    ...payload,
    code: payload.code.toUpperCase(),
    customers: [],
    createdBy: actor._id,
  });

  await logAudit({
    userId: actor._id,
    action: 'MANDAL_CREATED',
    entityType: 'Mandal',
    entityId: mandal._id,
    newValues: mandal.toObject(),
    req,
  });

  return mandal;
};

const updateMandal = async (id, payload, actor, req) => {
  const mandal = await Mandal.findById(id);
  if (!mandal) throw new AppError(404, 'Mandal not found');

  const prev = mandal.toObject();
  Object.assign(mandal, payload);
  if (payload.code) mandal.code = payload.code.toUpperCase();
  mandal.updatedBy = actor._id;
  await mandal.save();

  await logAudit({
    userId: actor._id,
    action: 'MANDAL_UPDATED',
    entityType: 'Mandal',
    entityId: mandal._id,
    previousValues: prev,
    newValues: mandal.toObject(),
    req,
  });

  return mandal;
};

const listMandals = async (query = {}) => {
  const { page, limit, skip, sort } = parsePagination(query);
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.search) {
    const regex = new RegExp(query.search, 'i');
    filter.$or = [{ name: regex }, { code: regex }, { district: regex }];
  }

  const [items, total] = await Promise.all([
    Mandal.find(filter).populate('customers', 'customerCode name contactNumber customerType').sort(sort).skip(skip).limit(limit).lean(),
    Mandal.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const getMandalById = async (id) => {
  const mandal = await Mandal.findById(id)
    .populate('customers', 'customerCode name contactNumber customerType status gstNumber')
    .lean();
  if (!mandal) throw new AppError(404, 'Mandal not found');
  return mandal;
};

const assignCustomersToMandal = async (id, customerIds, actor, req) => {
  const mandal = await Mandal.findById(id);
  if (!mandal) throw new AppError(404, 'Mandal not found');

  const uniqueInputIds = Array.from(new Set(customerIds.map(String)));
  const customers = await Customer.find({ _id: { $in: uniqueInputIds } });
  if (customers.length !== uniqueInputIds.length) {
    throw new AppError(404, 'One or more customers not found');
  }

  for (const cust of customers) {
    if (cust.customerType === 'Direct') {
      throw new AppError(
        400,
        `Customer "${cust.name}" has type "Direct" and cannot be assigned to a Mandal unless updated to "Mandal" or "Both"`
      );
    }
  }

  const existingSet = new Set(mandal.customers.map(String));
  const duplicates = uniqueInputIds.filter((cid) => existingSet.has(cid));
  if (duplicates.length > 0) {
    throw new AppError(
      409,
      'One or more customers are already assigned to this Mandal',
      { duplicateCustomerIds: duplicates },
      'DUPLICATE_MANDAL_CUSTOMER'
    );
  }

  mandal.customers.push(...uniqueInputIds);
  mandal.updatedBy = actor._id;
  await mandal.save();

  await logAudit({
    userId: actor._id,
    action: 'MANDAL_CUSTOMERS_ASSIGNED',
    entityType: 'Mandal',
    entityId: mandal._id,
    newValues: { assignedCustomerIds: uniqueInputIds },
    req,
  });

  return getMandalById(mandal._id);
};

const removeCustomerFromMandal = async (id, customerId, actor, req) => {
  const mandal = await Mandal.findById(id);
  if (!mandal) throw new AppError(404, 'Mandal not found');

  const beforeCount = mandal.customers.length;
  mandal.customers = mandal.customers.filter((c) => String(c) !== String(customerId));
  if (mandal.customers.length === beforeCount) {
    throw new AppError(404, 'Customer is not assigned to this Mandal');
  }

  mandal.updatedBy = actor._id;
  await mandal.save();

  await logAudit({
    userId: actor._id,
    action: 'MANDAL_CUSTOMER_REMOVED',
    entityType: 'Mandal',
    entityId: mandal._id,
    newValues: { removedCustomerId: customerId },
    req,
  });

  return getMandalById(mandal._id);
};

const getMandalCustomers = async (id) => {
  const mandal = await getMandalById(id);
  return {
    mandalId: mandal._id,
    code: mandal.code,
    name: mandal.name,
    customers: mandal.customers,
  };
};

const getMandalSummaries = async (mandalId = null, query = {}) => {
  const dateFilter = buildDateRangeFilter(query.startDate, query.endDate, 'saleDate');
  const match = {
    ...dateFilter,
    verificationStatus: VERIFICATION_STATUS.APPROVED,
    isCancelled: false,
  };
  if (mandalId) match.mandal = mandalId;

  const agg = await MandalSale.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$mandal',
        totalInvoices: { $sum: 1 },
        totalQuantity: { $sum: '$quantity' },
        totalSalesAmount: { $sum: '$totalAmount' },
        totalPaidAmount: { $sum: '$paidAmount' },
        totalPendingAmount: { $sum: '$pendingAmount' },
      },
    },
    {
      $lookup: {
        from: 'mandals',
        localField: '_id',
        foreignField: '_id',
        as: 'mandalDoc',
      },
    },
    { $unwind: { path: '$mandalDoc', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        mandalId: '$_id',
        code: '$mandalDoc.code',
        name: '$mandalDoc.name',
        totalInvoices: 1,
        totalQuantity: 1,
        totalSalesAmount: 1,
        totalPaidAmount: 1,
        totalPendingAmount: 1,
      },
    },
    { $sort: { totalSalesAmount: -1 } },
  ]);

  return mandalId ? agg[0] || { mandalId, totalInvoices: 0, totalQuantity: 0, totalSalesAmount: 0, totalPaidAmount: 0, totalPendingAmount: 0 } : agg;
};

module.exports = {
  createMandal,
  updateMandal,
  listMandals,
  getMandalById,
  assignCustomersToMandal,
  removeCustomerFromMandal,
  getMandalCustomers,
  getMandalSummaries,
};
