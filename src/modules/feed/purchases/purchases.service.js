const Purchase = require('./purchase.model');
const Supplier = require('../suppliers/supplier.model');
const RawMaterial = require('../products/rawMaterial.model');
const StockLedger = require('../../poultry/egg-stock/stockLedger.model');
const {
  PURCHASE_STATUS,
  QUALITY_STATUS,
  PAYMENT_STATUS,
  STOCK_MOVEMENT_TYPES,
} = require('../../../constants/enums');
const { calculatePurchaseAmounts } = require('../feed.calculator');
const AppError = require('../../../utils/AppError');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { buildDateRangeFilter } = require('../../../utils/dateUtils');
const { nextCode } = require('../../../services/sequence.service');
const { runInTransaction } = require('../../../services/transaction.service');
const { logAudit } = require('../../../services/audit.service');

const postAcceptedPurchaseStockAndFinalize = async (purchase, actor, req, session) => {
  if (purchase.status === PURCHASE_STATUS.FINALIZED && purchase.stockPosted) {
    return { alreadyFinalized: true, purchase };
  }

  for (const item of purchase.items) {
    const idempotencyKey = `PURCHASE_RECEIPT:${purchase._id}:${item.rawMaterial}`;
    const existingLedger = await StockLedger.findOne({ idempotencyKey }).session(session);
    if (existingLedger) continue;

    const rm = await RawMaterial.findById(item.rawMaterial).session(session);
    if (!rm) throw new AppError(404, 'Referenced raw material not found');

    const prevStock = rm.currentStock;
    const newStock = Number((prevStock + item.quantity).toFixed(3));
    rm.currentStock = newStock;
    rm.lastPurchaseRate = item.rate;
    rm.updatedBy = actor._id;
    await rm.save({ session });

    await StockLedger.create(
      [
        {
          domain: 'RAW_MATERIAL',
          itemId: rm._id,
          itemName: rm.name,
          referenceType: 'Purchase',
          referenceId: purchase._id,
          idempotencyKey,
          movementType: STOCK_MOVEMENT_TYPES.PURCHASE_RECEIPT,
          quantityAdded: item.quantity,
          quantityDeducted: 0,
          previousBalance: prevStock,
          newBalance: newStock,
          date: purchase.purchaseDate,
          user: actor._id,
          remarks: `Finalized purchase ${purchase.purchaseNumber}`,
        },
      ],
      { session }
    );
  }

  purchase.status = PURCHASE_STATUS.FINALIZED;
  purchase.stockPosted = true;
  purchase.finalizedBy = actor._id;
  purchase.finalizedAt = new Date();
  purchase.pendingAmount = Number((purchase.finalPayableAmount - purchase.paidAmount).toFixed(2));
  purchase.paymentStatus =
    purchase.pendingAmount === 0
      ? PAYMENT_STATUS.PAID
      : purchase.paidAmount > 0
      ? PAYMENT_STATUS.PARTIAL
      : PAYMENT_STATUS.UNPAID;
  purchase.updatedBy = actor._id;
  await purchase.save({ session });

  await logAudit(
    {
      userId: actor._id,
      action: 'PURCHASE_FINALIZED',
      entityType: 'Purchase',
      entityId: purchase._id,
      newValues: {
        purchaseNumber: purchase.purchaseNumber,
        finalPayableAmount: purchase.finalPayableAmount,
        rebateAmount: purchase.rebateAmount,
        stockPosted: true,
      },
      req,
    },
    session
  );

  return { alreadyFinalized: false, purchase };
};

const createPurchase = async (payload, actor, req) => {
  const supplier = await Supplier.findById(payload.supplier);
  if (!supplier || supplier.status !== 'Active') {
    throw new AppError(404, 'Active supplier not found');
  }

  const rmIds = payload.items.map((i) => i.rawMaterial);
  const materials = await RawMaterial.find({ _id: { $in: rmIds } });
  if (materials.length !== new Set(rmIds.map(String)).size) {
    throw new AppError(404, 'One or more raw materials were not found');
  }
  const matMap = new Map(materials.map((m) => [String(m._id), m]));

  const calc = calculatePurchaseAmounts(payload.items);
  const normalizedItems = calc.items.map((i) => ({
    ...i,
    unit: i.unit || matMap.get(String(i.rawMaterial))?.unit || 'kg',
  }));

  const purchaseNumber = await nextCode('purchase', 'PUR');
  const status = payload.isDraft ? PURCHASE_STATUS.DRAFT : PURCHASE_STATUS.PENDING_WEIGHMENT;

  const purchase = await Purchase.create({
    purchaseNumber,
    supplier: supplier._id,
    purchaseDate: payload.purchaseDate,
    items: normalizedItems,
    originalAmount: calc.originalAmount,
    rebateAmount: 0,
    finalPayableAmount: calc.originalAmount,
    paidAmount: 0,
    pendingAmount: calc.originalAmount,
    paymentStatus: PAYMENT_STATUS.UNPAID,
    truckNumber: payload.truckNumber?.toUpperCase(),
    qualityStatus: QUALITY_STATUS.PENDING,
    status,
    stockPosted: false,
    notes: payload.notes,
    createdBy: actor._id,
  });

  await logAudit({
    userId: actor._id,
    action: 'PURCHASE_CREATED',
    entityType: 'Purchase',
    entityId: purchase._id,
    newValues: purchase.toObject(),
    req,
  });

  return purchase;
};

const listPurchases = async (query = {}) => {
  const { page, limit, skip } = parsePagination(query);
  const filter = {
    ...buildDateRangeFilter(query.startDate, query.endDate, 'purchaseDate'),
  };
  if (query.supplier) filter.supplier = query.supplier;
  if (query.status) filter.status = query.status;
  if (query.qualityStatus) filter.qualityStatus = query.qualityStatus;
  if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;

  const [items, total] = await Promise.all([
    Purchase.find(filter)
      .populate('supplier', 'supplierCode name contactNumber')
      .populate('items.rawMaterial', 'code name unit')
      .populate('weighment')
      .populate('qualityCheck')
      .populate('rejection')
      .sort({ purchaseDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Purchase.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const getPurchaseById = async (id) => {
  const purchase = await Purchase.findById(id)
    .populate('supplier', 'supplierCode name contactNumber gstNumber address')
    .populate('items.rawMaterial', 'code name unit currentStock')
    .populate('weighment')
    .populate('qualityCheck')
    .populate('rejection')
    .populate('createdBy', 'name email')
    .populate('finalizedBy', 'name email')
    .lean();
  if (!purchase) throw new AppError(404, 'Purchase not found');
  return purchase;
};

const updateDraftPurchase = async (id, payload, actor, req) => {
  const purchase = await Purchase.findById(id);
  if (!purchase) throw new AppError(404, 'Purchase not found');
  if (purchase.status !== PURCHASE_STATUS.DRAFT) {
    throw new AppError(400, 'Only Draft purchases can be edited');
  }

  const prev = purchase.toObject();
  if (payload.supplier) purchase.supplier = payload.supplier;
  if (payload.purchaseDate) purchase.purchaseDate = payload.purchaseDate;
  if (payload.truckNumber !== undefined) purchase.truckNumber = payload.truckNumber.toUpperCase();
  if (payload.notes !== undefined) purchase.notes = payload.notes;

  if (payload.items) {
    const calc = calculatePurchaseAmounts(payload.items);
    purchase.items = calc.items;
    purchase.originalAmount = calc.originalAmount;
    purchase.finalPayableAmount = calc.originalAmount;
    purchase.pendingAmount = calc.originalAmount;
  }

  purchase.updatedBy = actor._id;
  await purchase.save();

  await logAudit({
    userId: actor._id,
    action: 'PURCHASE_UPDATED',
    entityType: 'Purchase',
    entityId: purchase._id,
    previousValues: prev,
    newValues: purchase.toObject(),
    req,
  });

  return purchase;
};

const submitPurchaseForInspection = async (id, actor, req) => {
  const purchase = await Purchase.findById(id);
  if (!purchase) throw new AppError(404, 'Purchase not found');
  if (purchase.status !== PURCHASE_STATUS.DRAFT) {
    throw new AppError(400, `Only Draft purchases can be submitted. Current status: ${purchase.status}`);
  }

  purchase.status = PURCHASE_STATUS.PENDING_WEIGHMENT;
  purchase.updatedBy = actor._id;
  await purchase.save();

  await logAudit({
    userId: actor._id,
    action: 'PURCHASE_SUBMITTED_FOR_INSPECTION',
    entityType: 'Purchase',
    entityId: purchase._id,
    newValues: { status: purchase.status },
    req,
  });

  return purchase;
};

const finalizePurchase = async (id, actor, req) => {
  return runInTransaction(async (session) => {
    const purchase = await Purchase.findById(id).session(session);
    if (!purchase) throw new AppError(404, 'Purchase not found');

    if (purchase.status === PURCHASE_STATUS.FINALIZED && purchase.stockPosted) {
      return { alreadyFinalized: true, purchase };
    }

    if (purchase.status === PURCHASE_STATUS.RETURNED || purchase.status === PURCHASE_STATUS.REJECTED) {
      throw new AppError(
        400,
        `Purchase in status "${purchase.status}" cannot be finalized directly. Use rejection negotiation if accepting with rebate.`
      );
    }

    if (!purchase.weighment) {
      throw new AppError(400, 'Cannot finalize purchase before weighment is recorded');
    }

    if (purchase.qualityStatus !== QUALITY_STATUS.APPROVED) {
      throw new AppError(400, 'Cannot finalize purchase before quality inspection is Approved');
    }

    return postAcceptedPurchaseStockAndFinalize(purchase, actor, req, session);
  });
};

module.exports = {
  postAcceptedPurchaseStockAndFinalize,
  createPurchase,
  listPurchases,
  getPurchaseById,
  updateDraftPurchase,
  submitPurchaseForInspection,
  finalizePurchase,
};
