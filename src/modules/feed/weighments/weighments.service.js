const Weighment = require('./weighment.model');
const Purchase = require('../purchases/purchase.model');
const RawMaterial = require('../products/rawMaterial.model');
const { calculateNetWeight } = require('../feed.calculator');
const { PURCHASE_STATUS } = require('../../../constants/enums');
const AppError = require('../../../utils/AppError');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { buildDateRangeFilter } = require('../../../utils/dateUtils');
const { nextCode } = require('../../../services/sequence.service');
const { runInTransaction } = require('../../../services/transaction.service');
const { logAudit } = require('../../../services/audit.service');

const recordWeighment = async (payload, actor, req) => {
  return runInTransaction(async (session) => {
    const purchase = await Purchase.findById(payload.purchase).session(session);
    if (!purchase) throw new AppError(404, 'Purchase not found');

    if (purchase.status === PURCHASE_STATUS.FINALIZED || purchase.status === PURCHASE_STATUS.RETURNED) {
      throw new AppError(400, `Cannot record weighment for purchase in status "${purchase.status}"`);
    }

    const existing = await Weighment.findOne({ purchase: purchase._id }).session(session);
    if (existing) {
      throw new AppError(409, 'Weighment has already been recorded for this purchase');
    }

    const { grossWeight, bagDeduction, netWeight } = calculateNetWeight({
      grossWeight: payload.grossWeight,
      bagDeduction: payload.bagDeduction,
    });

    const weighmentNumber = await nextCode('weighment', 'WGH', session);
    const truckNumber = payload.truckNumber.toUpperCase();

    const [weighment] = await Weighment.create(
      [
        {
          weighmentNumber,
          supplier: payload.supplier || purchase.supplier,
          purchase: purchase._id,
          truckNumber,
          grossWeight,
          bagDeduction,
          netWeight,
          weighmentDate: payload.weighmentDate || new Date(),
          notes: payload.notes,
          recordedBy: actor._id,
        },
      ],
      { session }
    );

    purchase.weighment = weighment._id;
    purchase.truckNumber = truckNumber;
    purchase.status = PURCHASE_STATUS.PENDING_QUALITY;
    purchase.updatedBy = actor._id;
    await purchase.save({ session });

    const rmIds = purchase.items.map((i) => i.rawMaterial);
    await RawMaterial.updateMany(
      { _id: { $in: rmIds } },
      {
        $set: {
          lastWeighment: {
            truckNumber,
            grossWeight,
            bagDeduction,
            netWeight,
            recordedAt: weighment.weighmentDate,
          },
        },
      },
      { session }
    );

    await logAudit(
      {
        userId: actor._id,
        action: 'WEIGHMENT_RECORDED',
        entityType: 'Weighment',
        entityId: weighment._id,
        newValues: {
          weighmentNumber,
          purchaseNumber: purchase.purchaseNumber,
          truckNumber,
          grossWeight,
          bagDeduction,
          netWeight,
        },
        req,
      },
      session
    );

    return { weighment, purchase };
  });
};

const listWeighments = async (query = {}) => {
  const { page, limit, skip } = parsePagination(query);
  const filter = {
    ...buildDateRangeFilter(query.startDate, query.endDate, 'weighmentDate'),
  };
  if (query.supplier) filter.supplier = query.supplier;
  if (query.purchase) filter.purchase = query.purchase;

  const [items, total] = await Promise.all([
    Weighment.find(filter)
      .populate('supplier', 'supplierCode name')
      .populate('purchase', 'purchaseNumber status')
      .populate('recordedBy', 'name email')
      .sort({ weighmentDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Weighment.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const getWeighmentById = async (id) => {
  const doc = await Weighment.findById(id)
    .populate('supplier', 'supplierCode name')
    .populate('purchase', 'purchaseNumber status originalAmount')
    .populate('recordedBy', 'name email')
    .lean();
  if (!doc) throw new AppError(404, 'Weighment record not found');
  return doc;
};

module.exports = {
  recordWeighment,
  listWeighments,
  getWeighmentById,
};
