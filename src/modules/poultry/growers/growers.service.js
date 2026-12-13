const GrowerBatch = require('./growerBatch.model');
const ChickBatch = require('../chicks/chickBatch.model');
const BatchTransfer = require('../batch-transfers/batchTransfer.model');
const { createVerificationEntry } = require('../stock-verification/stockVerification.service');
const { BATCH_STATUS, VERIFICATION_ENTITY_TYPES, VERIFICATION_STATUS } = require('../../../constants/enums');
const AppError = require('../../../utils/AppError');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { buildDateRangeFilter } = require('../../../utils/dateUtils');
const { nextCode } = require('../../../services/sequence.service');
const { runInTransaction } = require('../../../services/transaction.service');
const { logAudit } = require('../../../services/audit.service');

const calculateGrowerSurvival = (batch) => {
  const initialQuantity = Number(batch.initialQuantity) || 0;
  const approvedMortality = Number(batch.approvedMortality) || 0;
  const survivalCount = Math.max(0, initialQuantity - approvedMortality);
  const survivalRatePercent = initialQuantity > 0
    ? Number(((survivalCount / initialQuantity) * 100).toFixed(2))
    : 0;

  return {
    initialQuantity,
    approvedMortality,
    survivalCount,
    survivalRatePercent,
    transferredToLayerQuantity: Number(batch.transferredToLayerQuantity) || 0,
    currentAvailableQuantity: Number(batch.currentQuantity) || 0,
  };
};

const transferChicksToGrower = async (payload, actor, req) => {
  return runInTransaction(async (session) => {
    const chickBatch = await ChickBatch.findById(payload.chickBatchId).session(session);
    if (!chickBatch) throw new AppError(404, 'Source chick batch not found');

    if (payload.quantity > chickBatch.currentQuantity) {
      throw new AppError(
        400,
        `Transfer quantity (${payload.quantity}) exceeds available chick quantity (${chickBatch.currentQuantity})`
      );
    }

    const existingGrower = await GrowerBatch.findOne({ batchNumber: payload.batchNumber }).session(session);
    if (existingGrower) {
      throw new AppError(409, `Grower batch "${payload.batchNumber}" already exists`);
    }

    if (payload.idempotencyKey) {
      const dup = await BatchTransfer.findOne({ idempotencyKey: payload.idempotencyKey }).session(session);
      if (dup) throw new AppError(409, 'Duplicate transfer request rejected', { transferId: dup._id }, 'DUPLICATE_TRANSFER');
    }

    chickBatch.transferredQuantity += payload.quantity;
    chickBatch.currentQuantity -= payload.quantity;
    if (chickBatch.currentQuantity === 0) {
      chickBatch.status = BATCH_STATUS.TRANSFERRED;
    }
    chickBatch.updatedBy = actor._id;
    await chickBatch.save({ session });

    const [growerBatch] = await GrowerBatch.create(
      [
        {
          batchNumber: payload.batchNumber,
          chickBatch: chickBatch._id,
          transferDate: payload.transferDate,
          initialQuantity: payload.quantity,
          currentQuantity: payload.quantity,
          henCount: payload.henCount || 0,
          cockCount: payload.cockCount || 0,
          notes: payload.notes,
          createdBy: actor._id,
        },
      ],
      { session }
    );

    const transferNumber = await nextCode('batchTransfer', 'TRN', session);
    const [transferRecord] = await BatchTransfer.create(
      [
        {
          transferNumber,
          transferType: 'CHICK_TO_GROWER',
          idempotencyKey: payload.idempotencyKey,
          sourceModel: 'ChickBatch',
          sourceBatchId: chickBatch._id,
          parentBatchNumber: chickBatch.batchNumber,
          transferDate: payload.transferDate,
          totalTransferredQuantity: payload.quantity,
          remarks: payload.notes,
          createdBy: actor._id,
        },
      ],
      { session }
    );

    await logAudit(
      {
        userId: actor._id,
        action: 'CHICK_TO_GROWER_TRANSFERRED',
        entityType: 'GrowerBatch',
        entityId: growerBatch._id,
        newValues: {
          chickBatchId: chickBatch._id,
          growerBatchNumber: growerBatch.batchNumber,
          quantity: payload.quantity,
          transferNumber,
        },
        req,
      },
      session
    );

    return { growerBatch, transferRecord, remainingChickQuantity: chickBatch.currentQuantity };
  });
};

const listGrowerBatches = async (query = {}) => {
  const { page, limit, skip, sort } = parsePagination(query);
  const filter = {
    ...buildDateRangeFilter(query.startDate, query.endDate, 'transferDate'),
  };
  if (query.status) {
    const matched = Object.values(BATCH_STATUS).find(
      (s) => s.toLowerCase() === String(query.status).trim().toLowerCase()
    );
    filter.status = matched || query.status;
  }
  if (query.chickBatch) filter.chickBatch = query.chickBatch;
  if (query.search) {
    filter.batchNumber = new RegExp(query.search, 'i');
  }

  const [rawItems, total] = await Promise.all([
    GrowerBatch.find(filter)
      .populate('chickBatch', 'batchNumber supplier purchaseDate initialQuantity')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    GrowerBatch.countDocuments(filter),
  ]);

  const items = rawItems.map((g) => ({
    ...g,
    id: g._id,
    batchCode: g.batchNumber,
    sourceChickBatchCode: g.chickBatch?.batchNumber || '',
    remainingCount: g.currentQuantity,
    availableCount: g.currentQuantity,
    survivalCount: g.currentQuantity,
  }));

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const getGrowerBatchById = async (id) => {
  const batch = await GrowerBatch.findById(id)
    .populate('chickBatch', 'batchNumber supplier purchaseDate initialQuantity currentQuantity')
    .lean();
  if (!batch) throw new AppError(404, 'Grower batch not found');
  return {
    ...batch,
    survivalSummary: calculateGrowerSurvival(batch),
  };
};

const categorizeGrowerBatch = async (id, { henCount, cockCount, notes }, actor, req) => {
  const batch = await GrowerBatch.findById(id);
  if (!batch) throw new AppError(404, 'Grower batch not found');

  if (henCount + cockCount > batch.currentQuantity) {
    throw new AppError(
      400,
      `Hen (${henCount}) + Cock (${cockCount}) count exceeds current grower batch quantity (${batch.currentQuantity})`
    );
  }

  const prev = { henCount: batch.henCount, cockCount: batch.cockCount };
  batch.henCount = henCount;
  batch.cockCount = cockCount;
  if (notes !== undefined) batch.notes = notes;
  batch.updatedBy = actor._id;
  await batch.save();

  await logAudit({
    userId: actor._id,
    action: 'GROWER_CATEGORIZED',
    entityType: 'GrowerBatch',
    entityId: batch._id,
    previousValues: prev,
    newValues: { henCount, cockCount },
    req,
  });

  return batch;
};

const recordGrowerMortality = async (id, payload, actor, req) => {
  return runInTransaction(async (session) => {
    const batch = await GrowerBatch.findById(id).session(session);
    if (!batch) throw new AppError(404, 'Grower batch not found');

    if (payload.count > batch.currentQuantity) {
      throw new AppError(
        400,
        `Mortality count (${payload.count}) exceeds current grower quantity (${batch.currentQuantity})`
      );
    }

    batch.mortalityEntries.push({
      date: payload.date,
      count: payload.count,
      birdType: payload.birdType || 'unclassified',
      reason: payload.reason,
      notes: payload.notes,
      status: VERIFICATION_STATUS.PENDING,
      submittedBy: actor._id,
    });
    const addedEntry = batch.mortalityEntries[batch.mortalityEntries.length - 1];

    const verification = await createVerificationEntry(
      {
        entityType: VERIFICATION_ENTITY_TYPES.GROWER_MORTALITY,
        entityId: batch._id,
        subEntityId: addedEntry._id,
        entryDate: payload.date,
        summary: {
          batchNumber: batch.batchNumber,
          mortalityCount: payload.count,
          birdType: addedEntry.birdType,
          reason: payload.reason,
        },
        submittedBy: actor._id,
      },
      session
    );

    addedEntry.verificationId = verification._id;
    batch.updatedBy = actor._id;
    await batch.save({ session });

    await logAudit(
      {
        userId: actor._id,
        action: 'GROWER_MORTALITY_SUBMITTED',
        entityType: 'GrowerBatch',
        entityId: batch._id,
        newValues: {
          mortalityEntryId: addedEntry._id,
          verificationId: verification._id,
          count: payload.count,
        },
        req,
      },
      session
    );

    return {
      batchId: batch._id,
      batchNumber: batch.batchNumber,
      currentQuantity: batch.currentQuantity,
      mortalityEntry: addedEntry,
      verification,
    };
  });
};

const getGrowerSurvival = async (id) => {
  const batch = await GrowerBatch.findById(id).lean();
  if (!batch) throw new AppError(404, 'Grower batch not found');
  return {
    batchId: batch._id,
    batchNumber: batch.batchNumber,
    ...calculateGrowerSurvival(batch),
  };
};

const getGrowerHistory = async (id) => {
  const batch = await GrowerBatch.findById(id)
    .populate('chickBatch', 'batchNumber supplier purchaseDate initialQuantity')
    .populate('mortalityEntries.submittedBy', 'name email')
    .populate('mortalityEntries.verifiedBy', 'name email')
    .lean();
  if (!batch) throw new AppError(404, 'Grower batch not found');

  const transfers = await BatchTransfer.find({
    $or: [{ sourceBatchId: batch._id }, { parentBatchNumber: batch.batchNumber }],
  })
    .populate('splits.targetLayerBuilding', 'code name')
    .sort({ transferDate: 1 })
    .lean();

  return {
    growerBatch: batch,
    survivalSummary: calculateGrowerSurvival(batch),
    transfers,
  };
};

module.exports = {
  calculateGrowerSurvival,
  transferChicksToGrower,
  listGrowerBatches,
  getGrowerBatchById,
  categorizeGrowerBatch,
  recordGrowerMortality,
  getGrowerSurvival,
  getGrowerHistory,
};
