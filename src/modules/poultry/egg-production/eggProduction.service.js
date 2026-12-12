const EggProduction = require('./eggProduction.model');
const LayerBuilding = require('../layers/layerBuilding.model');
const LayerAllocation = require('../layers/layerAllocation.model');
const Vaccination = require('../vaccines/vaccination.model');
const { createVerificationEntry } = require('../stock-verification/stockVerification.service');
const { VERIFICATION_ENTITY_TYPES, VERIFICATION_STATUS } = require('../../../constants/enums');
const AppError = require('../../../utils/AppError');
const { startOfUtcDay, buildDateRangeFilter } = require('../../../utils/dateUtils');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { nextCode } = require('../../../services/sequence.service');
const { runInTransaction } = require('../../../services/transaction.service');
const { logAudit } = require('../../../services/audit.service');

const calculateEggTotals = ({
  singleYolkCount = 0,
  doubleYolkCount = 0,
  crackedEggCount = 0,
  rottenEggCount = 0,
}) => {
  const single = Number(singleYolkCount) || 0;
  const dbl = Number(doubleYolkCount) || 0;
  const cracked = Number(crackedEggCount) || 0;
  const rotten = Number(rottenEggCount) || 0;
  const saleableCount = single + dbl + cracked;
  const totalCount = saleableCount + rotten;
  return { single, dbl, cracked, rotten, saleableCount, totalCount };
};

const createEggProductionEntry = async (payload, actor, req) => {
  return runInTransaction(async (session) => {
    const building = await LayerBuilding.findById(payload.layerBuilding).session(session);
    if (!building) throw new AppError(404, 'Layer building not found');

    let allocation = null;
    if (payload.layerAllocation) {
      allocation = await LayerAllocation.findById(payload.layerAllocation).session(session);
      if (!allocation) throw new AppError(404, 'Layer allocation not found');
      if (String(allocation.layerBuilding) !== String(building._id)) {
        throw new AppError(400, 'Layer allocation does not belong to the selected layer building');
      }
      if (payload.dailyMortality && payload.dailyMortality > allocation.currentQuantity) {
        throw new AppError(
          400,
          `Daily mortality (${payload.dailyMortality}) exceeds allocation quantity (${allocation.currentQuantity})`
        );
      }
    }

    const { saleableCount, totalCount } = calculateEggTotals(payload);
    const submitNow = payload.submitForVerification !== false;
    const verificationStatus = submitNow ? VERIFICATION_STATUS.PENDING : VERIFICATION_STATUS.DRAFT;
    const entryNumber = await nextCode('eggProduction', 'EGG', session);
    const productionDate = startOfUtcDay(payload.productionDate);

    const [entry] = await EggProduction.create(
      [
        {
          entryNumber,
          productionDate,
          layerBuilding: building._id,
          layerAllocation: allocation?._id,
          growerBatch: allocation?.parentGrowerBatch || payload.growerBatch,
          singleYolkCount: payload.singleYolkCount,
          doubleYolkCount: payload.doubleYolkCount,
          crackedEggCount: payload.crackedEggCount,
          rottenEggCount: payload.rottenEggCount,
          saleableCount,
          totalCount,
          dailyMortality: payload.dailyMortality || 0,
          feedSuppliedKg: payload.feedSuppliedKg || 0,
          vaccineInfo: payload.vaccineInfo,
          notes: payload.notes,
          submittedBy: actor._id,
          verificationStatus,
        },
      ],
      { session }
    );

    let verification = null;
    if (submitNow) {
      verification = await createVerificationEntry(
        {
          entityType: VERIFICATION_ENTITY_TYPES.EGG_PRODUCTION,
          entityId: entry._id,
          entryDate: productionDate,
          summary: {
            entryNumber,
            layerBuilding: building.name,
            totalCount,
            saleableCount,
            dailyMortality: entry.dailyMortality,
          },
          submittedBy: actor._id,
        },
        session
      );
      entry.verificationId = verification._id;
      await entry.save({ session });
    }

    await logAudit(
      {
        userId: actor._id,
        action: 'EGG_PRODUCTION_RECORDED',
        entityType: 'EggProduction',
        entityId: entry._id,
        newValues: {
          entryNumber,
          productionDate,
          totalCount,
          saleableCount,
          verificationStatus,
        },
        req,
      },
      session
    );

    return { entry, verification };
  });
};

const createConsolidatedDailyLayerEntry = async (payload, actor, req) => {
  return runInTransaction(async (session) => {
    const productionDate = startOfUtcDay(payload.productionDate);
    const submitNow = payload.submitForVerification !== false;
    const verificationStatus = submitNow ? VERIFICATION_STATUS.PENDING : VERIFICATION_STATUS.DRAFT;
    const consolidatedGroupId = await nextCode('consolidatedDaily', 'DAILY', session);

    const results = [];

    for (let i = 0; i < payload.entries.length; i += 1) {
      const item = payload.entries[i];
      const building = await LayerBuilding.findById(item.layerBuilding).session(session);
      if (!building) {
        throw new AppError(404, `Entry #${i + 1}: Layer building not found`);
      }

      let allocation = null;
      if (item.layerAllocation) {
        allocation = await LayerAllocation.findById(item.layerAllocation).session(session);
        if (!allocation) {
          throw new AppError(404, `Entry #${i + 1}: Layer allocation not found`);
        }
        if (String(allocation.layerBuilding) !== String(building._id)) {
          throw new AppError(
            400,
            `Entry #${i + 1}: Allocation "${allocation.subBatchCode}" does not belong to building "${building.name}"`
          );
        }
        if (item.dailyMortality && item.dailyMortality > allocation.currentQuantity) {
          throw new AppError(
            400,
            `Entry #${i + 1}: Mortality (${item.dailyMortality}) exceeds allocation quantity (${allocation.currentQuantity})`
          );
        }
      } else if (item.dailyMortality && item.dailyMortality > building.currentChickenCount) {
        throw new AppError(
          400,
          `Entry #${i + 1}: Mortality (${item.dailyMortality}) exceeds building chicken count (${building.currentChickenCount})`
        );
      }

      const { saleableCount, totalCount } = calculateEggTotals(item);
      const entryNumber = await nextCode('eggProduction', 'EGG', session);

      const [entry] = await EggProduction.create(
        [
          {
            entryNumber,
            productionDate,
            layerBuilding: building._id,
            layerAllocation: allocation?._id,
            growerBatch: allocation?.parentGrowerBatch || item.growerBatch,
            singleYolkCount: item.singleYolkCount,
            doubleYolkCount: item.doubleYolkCount,
            crackedEggCount: item.crackedEggCount,
            rottenEggCount: item.rottenEggCount,
            saleableCount,
            totalCount,
            dailyMortality: item.dailyMortality || 0,
            feedSuppliedKg: item.feedSuppliedKg || 0,
            vaccineInfo: item.vaccineInfo,
            consolidatedGroupId,
            notes: item.notes,
            submittedBy: actor._id,
            verificationStatus,
          },
        ],
        { session }
      );

      let vaccination = null;
      if (item.vaccineInfo && item.vaccineInfo.vaccineName) {
        const vaccinationNumber = await nextCode('vaccination', 'VAC', session);
        [vaccination] = await Vaccination.create(
          [
            {
              vaccinationNumber,
              vaccineName: item.vaccineInfo.vaccineName,
              quantity: item.vaccineInfo.quantity || 0,
              administrationDate: productionDate,
              nextDueDate: item.vaccineInfo.nextDueDate,
              layerBuilding: building._id,
              layerAllocation: allocation?._id,
              notes: item.vaccineInfo.notes || `From consolidated entry ${consolidatedGroupId}`,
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
            entityType: VERIFICATION_ENTITY_TYPES.DAILY_LAYER_ENTRY,
            entityId: entry._id,
            entryDate: productionDate,
            summary: {
              consolidatedGroupId,
              entryNumber,
              layerBuilding: building.name,
              totalCount,
              saleableCount,
              dailyMortality: entry.dailyMortality,
              feedSuppliedKg: entry.feedSuppliedKg,
            },
            submittedBy: actor._id,
          },
          session
        );
        entry.verificationId = verification._id;
        await entry.save({ session });
      }

      results.push({ entry, verification, vaccination });
    }

    await logAudit(
      {
        userId: actor._id,
        action: 'CONSOLIDATED_DAILY_LAYER_ENTRY_CREATED',
        entityType: 'EggProduction',
        entityId: consolidatedGroupId,
        newValues: {
          consolidatedGroupId,
          productionDate,
          entryCount: results.length,
          verificationStatus,
        },
        req,
      },
      session
    );

    return {
      consolidatedGroupId,
      productionDate,
      count: results.length,
      entries: results,
    };
  });
};

const listEggProductions = async (query = {}) => {
  const { page, limit, skip } = parsePagination(query);
  const filter = {
    ...buildDateRangeFilter(query.startDate, query.endDate, 'productionDate'),
  };
  if (query.layerBuilding) filter.layerBuilding = query.layerBuilding;
  if (query.layerAllocation) filter.layerAllocation = query.layerAllocation;
  if (query.growerBatch) filter.growerBatch = query.growerBatch;
  if (query.verificationStatus) filter.verificationStatus = query.verificationStatus;

  const [items, total] = await Promise.all([
    EggProduction.find(filter)
      .populate('layerBuilding', 'code name')
      .populate('layerAllocation', 'subBatchCode')
      .populate('growerBatch', 'batchNumber')
      .populate('submittedBy', 'name email')
      .populate('verifiedBy', 'name email')
      .sort({ productionDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    EggProduction.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const getEggProductionById = async (id) => {
  const doc = await EggProduction.findById(id)
    .populate('layerBuilding', 'code name')
    .populate('layerAllocation', 'subBatchCode currentQuantity')
    .populate('growerBatch', 'batchNumber')
    .populate('submittedBy', 'name email')
    .populate('verifiedBy', 'name email')
    .lean();
  if (!doc) throw new AppError(404, 'Egg production record not found');
  return doc;
};

const updateDraftEggProduction = async (id, payload, actor, req) => {
  const doc = await EggProduction.findById(id);
  if (!doc) throw new AppError(404, 'Egg production record not found');

  if (
    doc.verificationStatus !== VERIFICATION_STATUS.DRAFT &&
    doc.verificationStatus !== VERIFICATION_STATUS.REJECTED &&
    doc.verificationStatus !== VERIFICATION_STATUS.CORRECTION_REQUIRED
  ) {
    throw new AppError(400, 'Only Draft, Rejected, or Correction Required entries can be edited');
  }

  const prev = doc.toObject();
  if (payload.singleYolkCount !== undefined) doc.singleYolkCount = payload.singleYolkCount;
  if (payload.doubleYolkCount !== undefined) doc.doubleYolkCount = payload.doubleYolkCount;
  if (payload.crackedEggCount !== undefined) doc.crackedEggCount = payload.crackedEggCount;
  if (payload.rottenEggCount !== undefined) doc.rottenEggCount = payload.rottenEggCount;
  if (payload.dailyMortality !== undefined) doc.dailyMortality = payload.dailyMortality;
  if (payload.feedSuppliedKg !== undefined) doc.feedSuppliedKg = payload.feedSuppliedKg;
  if (payload.notes !== undefined) doc.notes = payload.notes;

  const { saleableCount, totalCount } = calculateEggTotals(doc);
  doc.saleableCount = saleableCount;
  doc.totalCount = totalCount;
  await doc.save();

  await logAudit({
    userId: actor._id,
    action: 'EGG_PRODUCTION_UPDATED',
    entityType: 'EggProduction',
    entityId: doc._id,
    previousValues: prev,
    newValues: doc.toObject(),
    req,
  });

  return doc;
};

module.exports = {
  calculateEggTotals,
  createEggProductionEntry,
  createConsolidatedDailyLayerEntry,
  listEggProductions,
  getEggProductionById,
  updateDraftEggProduction,
};
