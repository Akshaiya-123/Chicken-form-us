const LayerBuilding = require('./layerBuilding.model');
const LayerAllocation = require('./layerAllocation.model');
const GrowerBatch = require('../growers/growerBatch.model');
const BatchTransfer = require('../batch-transfers/batchTransfer.model');
const { createVerificationEntry } = require('../stock-verification/stockVerification.service');
const { BATCH_STATUS, VERIFICATION_ENTITY_TYPES, VERIFICATION_STATUS } = require('../../../constants/enums');
const AppError = require('../../../utils/AppError');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { nextCode } = require('../../../services/sequence.service');
const { runInTransaction } = require('../../../services/transaction.service');
const { logAudit } = require('../../../services/audit.service');

const createLayerBuilding = async (payload, actor, req) => {
  const existing = await LayerBuilding.findOne({
    $or: [{ code: payload.code.toUpperCase() }, { name: payload.name }],
  });
  if (existing) throw new AppError(409, 'Layer building with this code or name already exists');

  const building = await LayerBuilding.create({
    ...payload,
    code: payload.code.toUpperCase(),
    currentChickenCount: 0,
    createdBy: actor._id,
  });

  await logAudit({
    userId: actor._id,
    action: 'LAYER_BUILDING_CREATED',
    entityType: 'LayerBuilding',
    entityId: building._id,
    newValues: building.toObject(),
    req,
  });

  return building;
};

const listLayerBuildings = async (query = {}) => {
  const { page, limit, skip, sort } = parsePagination(query);
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.search) {
    const regex = new RegExp(query.search, 'i');
    filter.$or = [{ code: regex }, { name: regex }];
  }

  const [rawItems, total] = await Promise.all([
    LayerBuilding.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    LayerBuilding.countDocuments(filter),
  ]);

  const items = rawItems.map((b) => ({
    ...b,
    id: b._id,
    layerName: b.name,
  }));

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const getLayerBuildingById = async (id) => {
  const building = await LayerBuilding.findById(id).lean();
  if (!building) throw new AppError(404, 'Layer building not found');

  const allocations = await LayerAllocation.find({ layerBuilding: id })
    .populate('parentGrowerBatch', 'batchNumber')
    .sort({ allocationDate: -1 })
    .lean();

  return {
    ...building,
    allocations,
  };
};

const updateLayerBuilding = async (id, payload, actor, req) => {
  const building = await LayerBuilding.findById(id);
  if (!building) throw new AppError(404, 'Layer building not found');

  const prev = building.toObject();
  if (payload.capacity !== undefined && payload.capacity > 0 && payload.capacity < building.currentChickenCount) {
    throw new AppError(
      400,
      `Capacity (${payload.capacity}) cannot be lower than current chicken count (${building.currentChickenCount})`
    );
  }

  Object.assign(building, payload);
  if (payload.code) building.code = payload.code.toUpperCase();
  building.updatedBy = actor._id;
  await building.save();

  await logAudit({
    userId: actor._id,
    action: 'LAYER_BUILDING_UPDATED',
    entityType: 'LayerBuilding',
    entityId: building._id,
    previousValues: prev,
    newValues: building.toObject(),
    req,
  });

  return building;
};

const getLayerWiseChickenCount = async () => {
  const buildings = await LayerBuilding.find().sort({ code: 1 }).lean();
  const activeAllocations = await LayerAllocation.aggregate([
    { $match: { currentQuantity: { $gt: 0 } } },
    {
      $group: {
        _id: '$layerBuilding',
        activeBatchesCount: { $sum: 1 },
        totalAllocatedBirds: { $sum: '$currentQuantity' },
      },
    },
  ]);

  const allocMap = new Map(activeAllocations.map((a) => [String(a._id), a]));

  const layers = buildings.map((b) => {
    const agg = allocMap.get(String(b._id));
    return {
      layerBuildingId: b._id,
      code: b.code,
      name: b.name,
      status: b.status,
      capacity: b.capacity,
      currentChickenCount: b.currentChickenCount,
      activeBatchesCount: agg ? agg.activeBatchesCount : 0,
      totalAllocatedBirds: agg ? agg.totalAllocatedBirds : 0,
    };
  });

  return {
    totalLayerChickens: layers.reduce((sum, l) => sum + l.currentChickenCount, 0),
    layers,
  };
};

const allocateBatchToLayer = async (payload, actor, req) => {
  return runInTransaction(async (session) => {
    const grower = await GrowerBatch.findById(payload.growerBatchId).session(session);
    if (!grower) throw new AppError(404, 'Source grower batch not found');

    if (payload.quantity > grower.currentQuantity) {
      throw new AppError(
        400,
        `Allocation quantity (${payload.quantity}) exceeds available grower batch quantity (${grower.currentQuantity})`
      );
    }

    const building = await LayerBuilding.findById(payload.layerBuildingId).session(session);
    if (!building || building.status !== 'Active') {
      throw new AppError(400, 'Target layer building not found or is not active');
    }

    if (building.capacity > 0 && building.currentChickenCount + payload.quantity > building.capacity) {
      throw new AppError(
        400,
        `Allocation exceeds layer building "${building.name}" capacity (${building.capacity})`
      );
    }

    const existingSub = await LayerAllocation.findOne({ subBatchCode: payload.subBatchCode }).session(session);
    if (existingSub) {
      throw new AppError(409, `Sub-batch code "${payload.subBatchCode}" already exists`);
    }

    grower.transferredToLayerQuantity += payload.quantity;
    grower.currentQuantity -= payload.quantity;
    grower.status = grower.currentQuantity === 0 ? BATCH_STATUS.TRANSFERRED : BATCH_STATUS.SPLIT;
    grower.updatedBy = actor._id;
    await grower.save({ session });

    const [allocation] = await LayerAllocation.create(
      [
        {
          subBatchCode: payload.subBatchCode,
          parentGrowerBatch: grower._id,
          originChickBatch: grower.chickBatch,
          layerBuilding: building._id,
          allocationDate: payload.allocationDate,
          initialQuantity: payload.quantity,
          currentQuantity: payload.quantity,
          lifecycleEvents: [
            {
              eventType: 'ALLOCATED_FROM_GROWER',
              date: payload.allocationDate,
              quantity: payload.quantity,
              toLayerBuilding: building._id,
              notes: payload.notes,
              recordedBy: actor._id,
            },
          ],
          notes: payload.notes,
          createdBy: actor._id,
        },
      ],
      { session }
    );

    building.currentChickenCount += payload.quantity;
    building.updatedBy = actor._id;
    await building.save({ session });

    const transferNumber = await nextCode('batchTransfer', 'TRN', session);
    const [transferRecord] = await BatchTransfer.create(
      [
        {
          transferNumber,
          transferType: 'GROWER_SPLIT_TO_LAYER',
          sourceModel: 'GrowerBatch',
          sourceBatchId: grower._id,
          parentBatchNumber: grower.batchNumber,
          transferDate: payload.allocationDate,
          totalTransferredQuantity: payload.quantity,
          splits: [
            {
              subBatchCode: allocation.subBatchCode,
              targetLayerBuilding: building._id,
              quantity: payload.quantity,
              layerAllocation: allocation._id,
            },
          ],
          remarks: payload.notes,
          createdBy: actor._id,
        },
      ],
      { session }
    );

    await logAudit(
      {
        userId: actor._id,
        action: 'LAYER_BATCH_ALLOCATED',
        entityType: 'LayerAllocation',
        entityId: allocation._id,
        newValues: {
          subBatchCode: allocation.subBatchCode,
          growerBatch: grower.batchNumber,
          layerBuilding: building.name,
          quantity: payload.quantity,
        },
        req,
      },
      session
    );

    return { allocation, transferRecord };
  });
};

const transferBetweenLayers = async (payload, actor, req) => {
  return runInTransaction(async (session) => {
    const sourceAlloc = await LayerAllocation.findById(payload.sourceAllocationId).session(session);
    if (!sourceAlloc) throw new AppError(404, 'Source layer allocation not found');

    if (payload.quantity > sourceAlloc.currentQuantity) {
      throw new AppError(
        400,
        `Transfer quantity (${payload.quantity}) exceeds available allocation quantity (${sourceAlloc.currentQuantity})`
      );
    }

    if (String(sourceAlloc.layerBuilding) === String(payload.targetLayerBuildingId)) {
      throw new AppError(400, 'Target layer building must be different from source layer building');
    }

    const sourceBuilding = await LayerBuilding.findById(sourceAlloc.layerBuilding).session(session);
    const targetBuilding = await LayerBuilding.findById(payload.targetLayerBuildingId).session(session);

    if (!targetBuilding || targetBuilding.status !== 'Active') {
      throw new AppError(400, 'Target layer building not found or inactive');
    }

    if (targetBuilding.capacity > 0 && targetBuilding.currentChickenCount + payload.quantity > targetBuilding.capacity) {
      throw new AppError(400, `Transfer exceeds target layer building "${targetBuilding.name}" capacity`);
    }

    if (payload.idempotencyKey) {
      const dup = await BatchTransfer.findOne({ idempotencyKey: payload.idempotencyKey }).session(session);
      if (dup) throw new AppError(409, 'Duplicate transfer request rejected', { transferId: dup._id }, 'DUPLICATE_TRANSFER');
    }

    const existingSub = await LayerAllocation.findOne({ subBatchCode: payload.targetSubBatchCode }).session(session);
    if (existingSub) {
      throw new AppError(409, `Sub-batch code "${payload.targetSubBatchCode}" already exists`);
    }

    sourceAlloc.transferredOutQuantity += payload.quantity;
    sourceAlloc.currentQuantity -= payload.quantity;
    if (sourceAlloc.currentQuantity === 0) {
      sourceAlloc.status = BATCH_STATUS.TRANSFERRED;
    }
    sourceAlloc.lifecycleEvents.push({
      eventType: 'TRANSFERRED_OUT_TO_LAYER',
      date: payload.transferDate,
      quantity: payload.quantity,
      fromLayerBuilding: sourceBuilding?._id,
      toLayerBuilding: targetBuilding._id,
      notes: payload.notes,
      recordedBy: actor._id,
    });
    sourceAlloc.updatedBy = actor._id;
    await sourceAlloc.save({ session });

    if (sourceBuilding) {
      sourceBuilding.currentChickenCount = Math.max(0, sourceBuilding.currentChickenCount - payload.quantity);
      sourceBuilding.updatedBy = actor._id;
      await sourceBuilding.save({ session });
    }

    const [targetAlloc] = await LayerAllocation.create(
      [
        {
          subBatchCode: payload.targetSubBatchCode,
          parentGrowerBatch: sourceAlloc.parentGrowerBatch,
          originChickBatch: sourceAlloc.originChickBatch,
          layerBuilding: targetBuilding._id,
          allocationDate: payload.transferDate,
          initialQuantity: payload.quantity,
          currentQuantity: payload.quantity,
          lifecycleEvents: [
            {
              eventType: 'TRANSFERRED_IN_FROM_LAYER',
              date: payload.transferDate,
              quantity: payload.quantity,
              fromLayerBuilding: sourceBuilding?._id,
              toLayerBuilding: targetBuilding._id,
              notes: payload.notes,
              recordedBy: actor._id,
            },
          ],
          notes: payload.notes,
          createdBy: actor._id,
        },
      ],
      { session }
    );

    targetBuilding.currentChickenCount += payload.quantity;
    targetBuilding.updatedBy = actor._id;
    await targetBuilding.save({ session });

    const transferNumber = await nextCode('batchTransfer', 'TRN', session);
    const [transferRecord] = await BatchTransfer.create(
      [
        {
          transferNumber,
          transferType: 'LAYER_TO_LAYER',
          idempotencyKey: payload.idempotencyKey,
          sourceModel: 'LayerAllocation',
          sourceBatchId: sourceAlloc._id,
          parentBatchNumber: sourceAlloc.subBatchCode,
          transferDate: payload.transferDate,
          totalTransferredQuantity: payload.quantity,
          splits: [
            {
              subBatchCode: targetAlloc.subBatchCode,
              targetLayerBuilding: targetBuilding._id,
              quantity: payload.quantity,
              layerAllocation: targetAlloc._id,
            },
          ],
          remarks: payload.notes,
          createdBy: actor._id,
        },
      ],
      { session }
    );

    await logAudit(
      {
        userId: actor._id,
        action: 'LAYER_TO_LAYER_TRANSFERRED',
        entityType: 'LayerAllocation',
        entityId: targetAlloc._id,
        newValues: {
          sourceSubBatch: sourceAlloc.subBatchCode,
          targetSubBatch: targetAlloc.subBatchCode,
          quantity: payload.quantity,
          transferNumber,
        },
        req,
      },
      session
    );

    return { sourceAllocation: sourceAlloc, targetAllocation: targetAlloc, transferRecord };
  });
};

const listLayerAllocations = async (query = {}) => {
  const { page, limit, skip, sort } = parsePagination(query);
  const filter = {};
  if (query.layerBuilding) filter.layerBuilding = query.layerBuilding;
  if (query.status) filter.status = query.status;
  if (query.search) filter.subBatchCode = new RegExp(query.search, 'i');

  const [rawItems, total] = await Promise.all([
    LayerAllocation.find(filter)
      .populate('layerBuilding', 'code name')
      .populate('parentGrowerBatch', 'batchNumber')
      .populate('originChickBatch', 'batchNumber')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    LayerAllocation.countDocuments(filter),
  ]);

  const items = rawItems.map((a) => ({
    ...a,
    id: a._id,
    batchCode: a.subBatchCode,
    layerName: a.layerBuilding?.name || '',
    birdCount: a.currentQuantity,
  }));

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const getLayerAllocationById = async (id) => {
  const alloc = await LayerAllocation.findById(id)
    .populate('layerBuilding', 'code name capacity currentChickenCount')
    .populate('parentGrowerBatch', 'batchNumber transferDate initialQuantity')
    .populate('originChickBatch', 'batchNumber supplier purchaseDate')
    .lean();
  if (!alloc) throw new AppError(404, 'Layer allocation not found');
  return alloc;
};

const recordLayerMortality = async (id, payload, actor, req) => {
  return runInTransaction(async (session) => {
    const alloc = await LayerAllocation.findById(id).session(session);
    if (!alloc) throw new AppError(404, 'Layer allocation not found');

    if (payload.count > alloc.currentQuantity) {
      throw new AppError(
        400,
        `Mortality count (${payload.count}) exceeds allocation available quantity (${alloc.currentQuantity})`
      );
    }

    alloc.mortalityEntries.push({
      date: payload.date,
      count: payload.count,
      reason: payload.reason,
      notes: payload.notes,
      status: VERIFICATION_STATUS.PENDING,
      submittedBy: actor._id,
    });
    const addedEntry = alloc.mortalityEntries[alloc.mortalityEntries.length - 1];

    const verification = await createVerificationEntry(
      {
        entityType: VERIFICATION_ENTITY_TYPES.LAYER_MORTALITY,
        entityId: alloc._id,
        subEntityId: addedEntry._id,
        entryDate: payload.date,
        summary: {
          subBatchCode: alloc.subBatchCode,
          mortalityCount: payload.count,
          reason: payload.reason,
        },
        submittedBy: actor._id,
      },
      session
    );

    addedEntry.verificationId = verification._id;
    alloc.updatedBy = actor._id;
    await alloc.save({ session });

    await logAudit(
      {
        userId: actor._id,
        action: 'LAYER_MORTALITY_SUBMITTED',
        entityType: 'LayerAllocation',
        entityId: alloc._id,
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
      allocationId: alloc._id,
      subBatchCode: alloc.subBatchCode,
      currentQuantity: alloc.currentQuantity,
      mortalityEntry: addedEntry,
      verification,
    };
  });
};

const getLayerLifecycle = async (id) => {
  const alloc = await LayerAllocation.findById(id)
    .populate('layerBuilding', 'code name')
    .populate('parentGrowerBatch', 'batchNumber transferDate')
    .populate('originChickBatch', 'batchNumber purchaseDate supplier')
    .populate('lifecycleEvents.fromLayerBuilding', 'code name')
    .populate('lifecycleEvents.toLayerBuilding', 'code name')
    .lean();

  if (!alloc) throw new AppError(404, 'Layer allocation not found');
  return {
    subBatchCode: alloc.subBatchCode,
    status: alloc.status,
    initialQuantity: alloc.initialQuantity,
    approvedMortality: alloc.approvedMortality,
    transferredOutQuantity: alloc.transferredOutQuantity,
    currentQuantity: alloc.currentQuantity,
    layerBuilding: alloc.layerBuilding,
    parentGrowerBatch: alloc.parentGrowerBatch,
    originChickBatch: alloc.originChickBatch,
    lifecycleEvents: alloc.lifecycleEvents,
    mortalityEntries: alloc.mortalityEntries,
  };
};

module.exports = {
  createLayerBuilding,
  listLayerBuildings,
  getLayerBuildingById,
  updateLayerBuilding,
  getLayerWiseChickenCount,
  allocateBatchToLayer,
  transferBetweenLayers,
  listLayerAllocations,
  getLayerAllocationById,
  recordLayerMortality,
  getLayerLifecycle,
};
