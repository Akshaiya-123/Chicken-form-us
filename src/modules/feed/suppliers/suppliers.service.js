const Supplier = require('./supplier.model');
const Purchase = require('../purchases/purchase.model');
const SupplierPayment = require('../receipts/supplierPayment.model');
const { PURCHASE_STATUS } = require('../../../constants/enums');
const AppError = require('../../../utils/AppError');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { nextCode } = require('../../../services/sequence.service');
const { logAudit } = require('../../../services/audit.service');

const createSupplier = async (payload, actor, req) => {
  const supplierCode = payload.supplierCode || (await nextCode('supplier', 'SUP'));
  const existing = await Supplier.findOne({ supplierCode });
  if (existing) throw new AppError(409, `Supplier code "${supplierCode}" already exists`);

  const supplier = await Supplier.create({
    ...payload,
    supplierCode,
    createdBy: actor._id,
  });

  await logAudit({
    userId: actor._id,
    action: 'SUPPLIER_CREATED',
    entityType: 'Supplier',
    entityId: supplier._id,
    newValues: supplier.toObject(),
    req,
  });

  return supplier;
};

const listSuppliers = async (query = {}) => {
  const { page, limit, skip, sort } = parsePagination(query);
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.search) {
    const regex = new RegExp(query.search, 'i');
    filter.$or = [{ name: regex }, { supplierCode: regex }, { contactNumber: regex }, { gstNumber: regex }];
  }

  const [items, total] = await Promise.all([
    Supplier.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Supplier.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const getSupplierById = async (id) => {
  const supplier = await Supplier.findById(id).lean();
  if (!supplier) throw new AppError(404, 'Supplier not found');
  return supplier;
};

const updateSupplier = async (id, payload, actor, req) => {
  const supplier = await Supplier.findById(id);
  if (!supplier) throw new AppError(404, 'Supplier not found');

  const prev = supplier.toObject();
  Object.assign(supplier, payload);
  supplier.updatedBy = actor._id;
  await supplier.save();

  await logAudit({
    userId: actor._id,
    action: 'SUPPLIER_UPDATED',
    entityType: 'Supplier',
    entityId: supplier._id,
    previousValues: prev,
    newValues: supplier.toObject(),
    req,
  });

  return supplier;
};

const getSupplierFinancialSummary = async (supplierId) => {
  const supplier = await Supplier.findById(supplierId).lean();
  if (!supplier) throw new AppError(404, 'Supplier not found');

  const [purchaseAgg, purchases, payments] = await Promise.all([
    Purchase.aggregate([
      { $match: { supplier: supplier._id, status: PURCHASE_STATUS.FINALIZED } },
      {
        $group: {
          _id: null,
          totalPurchases: { $sum: 1 },
          totalFinalPayable: { $sum: '$finalPayableAmount' },
          totalPaid: { $sum: '$paidAmount' },
          totalPending: { $sum: '$pendingAmount' },
        },
      },
    ]),
    Purchase.find({ supplier: supplier._id }).sort({ purchaseDate: -1 }).lean(),
    SupplierPayment.find({ supplier: supplier._id }).sort({ paymentDate: -1 }).lean(),
  ]);

  const agg = purchaseAgg[0] || {
    totalPurchases: 0,
    totalFinalPayable: 0,
    totalPaid: 0,
    totalPending: 0,
  };

  return {
    supplier,
    summary: {
      ...agg,
      openingBalance: supplier.openingBalance || 0,
      totalOutstanding: (supplier.openingBalance || 0) + agg.totalPending,
    },
    purchases,
    payments,
  };
};

module.exports = {
  createSupplier,
  listSuppliers,
  getSupplierById,
  updateSupplier,
  getSupplierFinancialSummary,
};
