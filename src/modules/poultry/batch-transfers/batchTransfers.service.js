const BatchTransfer = require('./batchTransfer.model');
const GrowerBatch = require('../growers/growerBatch.model');
const LayerBuilding = require('../layers/layerBuilding.model');
const LayerAllocation = require('../layers/layerAllocation.model');
const { BATCH_STATUS } = require('../../../constants/enums');
const AppError = require('../../../utils/AppError');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { buildDateRangeFilter } = require('../../../utils/dateUtils');
const { nextCode } = require('../../../services/sequence.service');
const { runInTransaction } = require('../../../services/transaction.service');
const { logAudit } = require('../../../services/audit.service');

const indexToSuffix = (index) => {
  let n = index;
  let suffix = '';
  do {
    suffix = String.fromCharCode(65 + (n % 26)) + suffix;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return suffix;
};

const prepareBatchSplits = ({ parentBatchNumber, availableQuantity, splits, existingSubCount = 0 }) => {
  if (!Array.isArray(splits) || splits.length === 0) {
    throw new AppError(400, 'At least one split destination is required');
  }

  let totalTransferred = 0;
  const seenCodes = new Set();
  const prepared = [];

  for (let i = 0; i < splits.length; i += 1) {
    const item = splits[i];
    const qty = Number(item.quantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      throw new AppError(400, `Split quantity at index ${i} must be a positive integer`);
    }

    const code = item.subBatchCode
      ? String(item.subBatchCode).trim()
      : `${parentBatchNumber}-${indexToSuffix(existingSubCount + i)}`;

    if (seenCodes.has(code)) {
      throw new AppError(400, `Duplicate sub-batch code "${code}" within split payload`);
    }
    seenCodes.add(code);
    totalTransferred += qty;

    prepared.push({
      subBatchCode: code,
      targetLayerBuildingId: item.targetLayerBuildingId,
      quantity: qty,
    });
  }

  if (totalTransferred > availableQuantity) {
    throw new AppError(
      400,
      `Total split quantity (${totalTransferred}) exceeds available grower batch quantity (${availableQuantity})`,
      { totalTransferred, availableQuantity },
      'TRANSFER_EXCEEDS_AVAILABLE'
    );
  }

  return {
    totalTransferred,
    preparedSplits: prepared,
  };
};

const splitAndTransferGrowerBatch = async (payload, actor, req) => {
  return runInTransaction(async (session) => {
    if (payload.idempotencyKey) {
      const existingTransfer = await BatchTransfer.findOne({ idempotencyKey: payload.idempotencyKey }).session(session);
      if (existingTransfer) {
        throw new AppError(
          409,
          'Duplicate batch split/transfer rejected',
          { transferId: existingTransfer._id, transferNumber: existingTransfer.transferNumber },
          'DUPLICATE_TRANSFER'
        );
      }
    }

    const grower = await GrowerBatch.findById(payload.growerBatchId).session(session);
    if (!grower) throw new AppError(404, 'Grower batch not found');

    const existingSubsCount = await LayerAllocation.countDocuments({
      parentGrowerBatch: grower._id,
    }).session(session);

    const { totalTransferred, preparedSplits } = prepareBatchSplits({
      parentBatchNumber: grower.batchNumber,
      availableQuantity: grower.currentQuantity,
      splits: payload.splits,
      existingSubCount: existingSubsCount,
    });

    const codes = preparedSplits.map((s) => s.subBatchCode);
    const duplicateCodeDocs = await LayerAllocation.find({ subBatchCode: { $in: codes } }).session(session);
    if (duplicateCodeDocs.length > 0) {
      throw new AppError(
        409,
        `Sub-batch code(s) already exist: ${duplicateCodeDocs.map((d) => d.subBatchCode).join(', ')}`,
        undefined,
        'DUPLICATE_SUB_BATCH'
      );
    }

    const buildingQtyMap = new Map();
    for (const s of preparedSplits) {
      const bId = String(s.targetLayerBuildingId);
      buildingQtyMap.set(bId, (buildingQtyMap.get(bId) || 0) + s.quantity);
    }

    const buildingIds = Array.from(buildingQtyMap.keys());
    const buildings = await LayerBuilding.find({ _id: { $in: buildingIds } }).session(session);
    if (buildings.length !== buildingIds.length) {
      throw new AppError(404, 'One or more target layer buildings were not found');
    }

    const buildingMap = new Map(buildings.map((b) => [String(b._id), b]));
    for (const [bId, addQty] of buildingQtyMap.entries()) {
      const b = buildingMap.get(bId);
      if (b.status !== 'Active') {
        throw new AppError(400, `Target layer building "${b.name}" is not Active`);
      }
      if (b.capacity > 0 && b.currentChickenCount + addQty > b.capacity) {
        throw new AppError(
          400,
          `Transfer of ${addQty} birds exceeds capacity (${b.capacity}) of "${b.name}"`
        );
      }
    }

    grower.transferredToLayerQuantity += totalTransferred;
    grower.currentQuantity -= totalTransferred;
    grower.status = grower.currentQuantity === 0 ? BATCH_STATUS.TRANSFERRED : BATCH_STATUS.SPLIT;
    grower.updatedBy = actor._id;
    await grower.save({ session });

    const createdAllocations = [];
    const splitRecords = [];

    for (const s of preparedSplits) {
      const building = buildingMap.get(String(s.targetLayerBuildingId));
      const [alloc] = await LayerAllocation.create(
        [
          {
            subBatchCode: s.subBatchCode,
            parentGrowerBatch: grower._id,
            originChickBatch: grower.chickBatch,
            layerBuilding: building._id,
            allocationDate: payload.transferDate,
            initialQuantity: s.quantity,
            currentQuantity: s.quantity,
            lifecycleEvents: [
              {
                eventType: 'SPLIT_TRANSFERRED_FROM_GROWER',
                date: payload.transferDate,
                quantity: s.quantity,
                toLayerBuilding: building._id,
                notes: payload.remarks,
                recordedBy: actor._id,
              },
            ],
            notes: payload.remarks,
            createdBy: actor._id,
          },
        ],
        { session }
      );

      building.currentChickenCount += s.quantity;
      building.updatedBy = actor._id;

      createdAllocations.push(alloc);
      splitRecords.push({
        subBatchCode: s.subBatchCode,
        targetLayerBuilding: building._id,
        quantity: s.quantity,
        layerAllocation: alloc._id,
      });
    }

    for (const building of buildingMap.values()) {
      await building.save({ session });
    }

    const transferNumber = await nextCode('batchTransfer', 'TRN', session);
    const [batchTransfer] = await BatchTransfer.create(
      [
        {
          transferNumber,
          transferType: 'GROWER_SPLIT_TO_LAYER',
          idempotencyKey: payload.idempotencyKey,
          sourceModel: 'GrowerBatch',
          sourceBatchId: grower._id,
          parentBatchNumber: grower.batchNumber,
          transferDate: payload.transferDate,
          totalTransferredQuantity: totalTransferred,
          splits: splitRecords,
          remarks: payload.remarks,
          createdBy: actor._id,
        },
      ],
      { session }
    );

    await logAudit(
      {
        userId: actor._id,
        action: 'GROWER_BATCH_SPLIT_TRANSFERRED',
        entityType: 'BatchTransfer',
        entityId: batchTransfer._id,
        newValues: {
          transferNumber,
          parentBatchNumber: grower.batchNumber,
          totalTransferred,
          splits: splitRecords.map((sr) => ({
            subBatchCode: sr.subBatchCode,
            quantity: sr.quantity,
            targetLayerBuilding: sr.targetLayerBuilding,
          })),
        },
        req,
      },
      session
    );

    return {
      transfer: batchTransfer,
      growerBatch: {
        id: grower._id,
        batchNumber: grower.batchNumber,
        remainingQuantity: grower.currentQuantity,
        status: grower.status,
      },
      allocations: createdAllocations,
    };
  });
};

const listBatchTransfers = async (query = {}) => {
  const { page, limit, skip } = parsePagination(query);
  const filter = {
    ...buildDateRangeFilter(query.startDate, query.endDate, 'transferDate'),
  };
  if (query.transferType) {
    filter.transferType = query.transferType;
  } else if (query.type === 'GROWER_TO_LAYER') {
    filter.transferType = 'GROWER_SPLIT_TO_LAYER';
  } else if (query.type) {
    filter.transferType = query.type;
  }
  if (query.sourceBatchId) filter.sourceBatchId = query.sourceBatchId;

  const [rawItems, total] = await Promise.all([
    BatchTransfer.find(filter)
      .populate('splits.targetLayerBuilding', 'code name')
      .populate('createdBy', 'name email')
      .sort({ transferDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    BatchTransfer.countDocuments(filter),
  ]);

  const items = rawItems.map((t) => ({
    ...t,
    id: t._id,
  }));

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const getBatchTransferById = async (id) => {
  const doc = await BatchTransfer.findById(id)
    .populate('splits.targetLayerBuilding', 'code name')
    .populate('splits.layerAllocation', 'subBatchCode currentQuantity status')
    .populate('createdBy', 'name email')
    .lean();
  if (!doc) throw new AppError(404, 'Batch transfer not found');
  return doc;
};

module.exports = {
  indexToSuffix,
  prepareBatchSplits,
  splitAndTransferGrowerBatch,
  listBatchTransfers,
  getBatchTransferById,
};
