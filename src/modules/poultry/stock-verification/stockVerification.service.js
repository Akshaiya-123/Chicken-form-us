const StockVerification = require('./stockVerification.model');
const ChickBatch = require('../chicks/chickBatch.model');
const GrowerBatch = require('../growers/growerBatch.model');
const LayerAllocation = require('../layers/layerAllocation.model');
const LayerBuilding = require('../layers/layerBuilding.model');
const EggProduction = require('../egg-production/eggProduction.model');
const MandalSale = require('../mandal-sales/mandalSale.model');
const DirectSale = require('../direct-sales/directSale.model');
const SalesReturn = require('../mandal-sales/salesReturn.model');
const { postEggStockMovement } = require('../egg-stock/eggStock.service');
const {
  VERIFICATION_STATUS,
  VERIFICATION_ENTITY_TYPES,
  STOCK_MOVEMENT_TYPES,
} = require('../../../constants/enums');
const AppError = require('../../../utils/AppError');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { buildDateRangeFilter } = require('../../../utils/dateUtils');
const { nextCode } = require('../../../services/sequence.service');
const { runInTransaction } = require('../../../services/transaction.service');
const { assertNotSelfApproval } = require('../../../middleware/authorize');
const { logAudit } = require('../../../services/audit.service');

const createVerificationEntry = async (
  { entityType, entityId, subEntityId = null, entryDate, summary = {}, submittedBy, initialStatus = VERIFICATION_STATUS.PENDING },
  session
) => {
  const verificationNumber = await nextCode('stockVerification', 'VER', session);
  const payload = {
    verificationNumber,
    entityType,
    entityId,
    subEntityId,
    entryDate: entryDate || new Date(),
    summary,
    status: initialStatus,
    submittedBy,
    submittedAt: new Date(),
    history: [
      {
        status: initialStatus,
        action: initialStatus === VERIFICATION_STATUS.PENDING ? 'SUBMITTED' : 'CREATED_DRAFT',
        actor: submittedBy,
        timestamp: new Date(),
      },
    ],
  };

  if (session) {
    const [doc] = await StockVerification.create([payload], { session });
    return doc;
  }
  return StockVerification.create(payload);
};

const listPendingVerifications = async (query = {}) => {
  const { page, limit, skip } = parsePagination(query);
  const filter = {
    status: VERIFICATION_STATUS.PENDING,
    ...buildDateRangeFilter(query.startDate, query.endDate, 'entryDate'),
  };
  if (query.entityType) filter.entityType = query.entityType;

  const [items, total] = await Promise.all([
    StockVerification.find(filter)
      .populate('submittedBy', 'name email')
      .sort({ submittedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    StockVerification.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const listVerificationHistory = async (query = {}) => {
  const { page, limit, skip } = parsePagination(query);
  const filter = {
    ...buildDateRangeFilter(query.startDate, query.endDate, 'entryDate'),
  };
  if (query.status) filter.status = query.status;
  if (query.entityType) filter.entityType = query.entityType;

  const [items, total] = await Promise.all([
    StockVerification.find(filter)
      .populate('submittedBy', 'name email')
      .populate('verifier', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    StockVerification.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const getVerificationById = async (id) => {
  const doc = await StockVerification.findById(id)
    .populate('submittedBy', 'name email')
    .populate('verifier', 'name email')
    .populate('history.actor', 'name email')
    .lean();
  if (!doc) throw new AppError(404, 'Verification record not found');
  return doc;
};

const submitDraftForVerification = async ({ entityType, entityId, subEntityId = null }, actor, req) => {
  return runInTransaction(async (session) => {
    let existing = await StockVerification.findOne({
      entityType,
      entityId,
      subEntityId: subEntityId || null,
    }).session(session);

    if (existing) {
      if (existing.status === VERIFICATION_STATUS.APPROVED) {
        throw new AppError(400, 'Approved record cannot be resubmitted');
      }
      if (existing.status === VERIFICATION_STATUS.PENDING) {
        return existing;
      }
      existing.status = VERIFICATION_STATUS.PENDING;
      existing.submittedBy = actor._id;
      existing.submittedAt = new Date();
      existing.history.push({
        status: VERIFICATION_STATUS.PENDING,
        action: 'SUBMITTED',
        actor: actor._id,
        timestamp: new Date(),
      });
      await existing.save({ session });
    } else {
      let summary = {};
      let entryDate = new Date();

      if (entityType === VERIFICATION_ENTITY_TYPES.EGG_PRODUCTION || entityType === VERIFICATION_ENTITY_TYPES.DAILY_LAYER_ENTRY) {
        const prod = await EggProduction.findById(entityId).session(session);
        if (!prod) throw new AppError(404, 'Egg production entry not found');
        prod.verificationStatus = VERIFICATION_STATUS.PENDING;
        prod.submittedBy = actor._id;
        entryDate = prod.productionDate;
        summary = { entryNumber: prod.entryNumber, totalCount: prod.totalCount, saleableCount: prod.saleableCount };
        existing = await createVerificationEntry(
          { entityType, entityId, entryDate, summary, submittedBy: actor._id },
          session
        );
        prod.verificationId = existing._id;
        await prod.save({ session });
      } else if (entityType === VERIFICATION_ENTITY_TYPES.MANDAL_SALE) {
        const sale = await MandalSale.findById(entityId).session(session);
        if (!sale) throw new AppError(404, 'Mandal sale not found');
        sale.verificationStatus = VERIFICATION_STATUS.PENDING;
        sale.submittedBy = actor._id;
        entryDate = sale.saleDate;
        summary = { invoiceNumber: sale.invoiceNumber, eggCategory: sale.eggCategory, quantity: sale.quantity, totalAmount: sale.totalAmount };
        existing = await createVerificationEntry(
          { entityType, entityId, entryDate, summary, submittedBy: actor._id },
          session
        );
        sale.verificationId = existing._id;
        await sale.save({ session });
      } else if (entityType === VERIFICATION_ENTITY_TYPES.DIRECT_SALE) {
        const sale = await DirectSale.findById(entityId).session(session);
        if (!sale) throw new AppError(404, 'Direct sale not found');
        sale.verificationStatus = VERIFICATION_STATUS.PENDING;
        sale.submittedBy = actor._id;
        entryDate = sale.saleDate;
        summary = { invoiceNumber: sale.invoiceNumber, eggCategory: sale.eggCategory, quantity: sale.quantity, totalAmount: sale.totalAmount };
        existing = await createVerificationEntry(
          { entityType, entityId, entryDate, summary, submittedBy: actor._id },
          session
        );
        sale.verificationId = existing._id;
        await sale.save({ session });
      } else if (entityType === VERIFICATION_ENTITY_TYPES.SALES_RETURN) {
        const ret = await SalesReturn.findById(entityId).session(session);
        if (!ret) throw new AppError(404, 'Sales return not found');
        ret.verificationStatus = VERIFICATION_STATUS.PENDING;
        ret.submittedBy = actor._id;
        entryDate = ret.returnDate;
        summary = { returnNumber: ret.returnNumber, eggCategory: ret.eggCategory, quantity: ret.quantity };
        existing = await createVerificationEntry(
          { entityType, entityId, entryDate, summary, submittedBy: actor._id },
          session
        );
        ret.verificationId = existing._id;
        await ret.save({ session });
      } else {
        throw new AppError(400, `Unsupported entityType for submission: ${entityType}`);
      }
    }

    await logAudit(
      {
        userId: actor._id,
        action: 'VERIFICATION_SUBMITTED',
        entityType: 'StockVerification',
        entityId: existing._id,
        newValues: { entityType, entityId, status: existing.status },
        req,
      },
      session
    );

    return existing;
  });
};

const finalizeEntityOnApproval = async (verification, verifier, session) => {
  const now = new Date();

  switch (verification.entityType) {
    case VERIFICATION_ENTITY_TYPES.CHICK_MORTALITY: {
      const batch = await ChickBatch.findById(verification.entityId).session(session);
      if (!batch) throw new AppError(404, 'Chick batch not found');
      const entry = batch.mortalityEntries.id(verification.subEntityId);
      if (!entry) throw new AppError(404, 'Chick mortality entry not found');
      if (entry.status === VERIFICATION_STATUS.APPROVED) return;
      if (entry.count > batch.currentQuantity) {
        throw new AppError(400, `Mortality count (${entry.count}) exceeds current chick quantity (${batch.currentQuantity})`);
      }
      entry.status = VERIFICATION_STATUS.APPROVED;
      entry.verifiedBy = verifier._id;
      entry.verifiedAt = now;
      batch.approvedMortality += entry.count;
      batch.currentQuantity -= entry.count;
      batch.updatedBy = verifier._id;
      await batch.save({ session });
      break;
    }

    case VERIFICATION_ENTITY_TYPES.GROWER_MORTALITY: {
      const batch = await GrowerBatch.findById(verification.entityId).session(session);
      if (!batch) throw new AppError(404, 'Grower batch not found');
      const entry = batch.mortalityEntries.id(verification.subEntityId);
      if (!entry) throw new AppError(404, 'Grower mortality entry not found');
      if (entry.status === VERIFICATION_STATUS.APPROVED) return;
      if (entry.count > batch.currentQuantity) {
        throw new AppError(400, `Mortality count (${entry.count}) exceeds current grower quantity (${batch.currentQuantity})`);
      }
      entry.status = VERIFICATION_STATUS.APPROVED;
      entry.verifiedBy = verifier._id;
      entry.verifiedAt = now;
      batch.approvedMortality += entry.count;
      batch.currentQuantity -= entry.count;
      if (entry.birdType === 'hen') batch.henCount = Math.max(0, batch.henCount - entry.count);
      if (entry.birdType === 'cock') batch.cockCount = Math.max(0, batch.cockCount - entry.count);
      batch.updatedBy = verifier._id;
      await batch.save({ session });
      break;
    }

    case VERIFICATION_ENTITY_TYPES.LAYER_MORTALITY: {
      const alloc = await LayerAllocation.findById(verification.entityId).session(session);
      if (!alloc) throw new AppError(404, 'Layer allocation not found');
      const entry = alloc.mortalityEntries.id(verification.subEntityId);
      if (!entry) throw new AppError(404, 'Layer mortality entry not found');
      if (entry.status === VERIFICATION_STATUS.APPROVED) return;
      if (entry.count > alloc.currentQuantity) {
        throw new AppError(400, `Mortality count (${entry.count}) exceeds allocation quantity (${alloc.currentQuantity})`);
      }
      const building = await LayerBuilding.findById(alloc.layerBuilding).session(session);
      if (!building) throw new AppError(404, 'Layer building not found');

      entry.status = VERIFICATION_STATUS.APPROVED;
      entry.verifiedBy = verifier._id;
      entry.verifiedAt = now;
      alloc.approvedMortality += entry.count;
      alloc.currentQuantity -= entry.count;
      alloc.lifecycleEvents.push({
        eventType: 'MORTALITY_APPROVED',
        date: entry.date,
        quantity: entry.count,
        fromLayerBuilding: building._id,
        notes: entry.reason,
        recordedBy: verifier._id,
      });
      alloc.updatedBy = verifier._id;
      await alloc.save({ session });

      building.currentChickenCount = Math.max(0, building.currentChickenCount - entry.count);
      building.updatedBy = verifier._id;
      await building.save({ session });
      break;
    }

    case VERIFICATION_ENTITY_TYPES.EGG_PRODUCTION:
    case VERIFICATION_ENTITY_TYPES.DAILY_LAYER_ENTRY: {
      const prod = await EggProduction.findById(verification.entityId).session(session);
      if (!prod) throw new AppError(404, 'Egg production record not found');
      if (prod.verificationStatus === VERIFICATION_STATUS.APPROVED) return;

      prod.verificationStatus = VERIFICATION_STATUS.APPROVED;
      prod.verifiedBy = verifier._id;
      prod.verifiedAt = now;
      await prod.save({ session });

      const categories = [
        { key: 'singleYolk', count: prod.singleYolkCount },
        { key: 'doubleYolk', count: prod.doubleYolkCount },
        { key: 'cracked', count: prod.crackedEggCount },
      ];

      for (const cat of categories) {
        if (cat.count > 0) {
          await postEggStockMovement(
            {
              date: prod.productionDate,
              movementType: STOCK_MOVEMENT_TYPES.PRODUCTION,
              eggCategory: cat.key,
              quantityAdded: cat.count,
              referenceType: 'EggProduction',
              referenceId: prod._id,
              idempotencyKey: `EGG_PRODUCTION:${prod._id}:${cat.key}`,
              userId: verifier._id,
              approvalReference: verification._id,
              remarks: `Approved egg production ${prod.entryNumber}`,
            },
            session
          );
        }
      }

      if (prod.dailyMortality > 0 && prod.layerAllocation) {
        const alloc = await LayerAllocation.findById(prod.layerAllocation).session(session);
        if (!alloc) throw new AppError(404, 'Referenced layer allocation not found');
        if (prod.dailyMortality > alloc.currentQuantity) {
          throw new AppError(400, `Daily mortality (${prod.dailyMortality}) exceeds allocation quantity (${alloc.currentQuantity})`);
        }
        const building = await LayerBuilding.findById(alloc.layerBuilding).session(session);
        alloc.approvedMortality += prod.dailyMortality;
        alloc.currentQuantity -= prod.dailyMortality;
        alloc.mortalityEntries.push({
          date: prod.productionDate,
          count: prod.dailyMortality,
          reason: 'Consolidated daily layer entry',
          status: VERIFICATION_STATUS.APPROVED,
          verificationId: verification._id,
          submittedBy: prod.submittedBy,
          verifiedBy: verifier._id,
          verifiedAt: now,
        });
        await alloc.save({ session });
        if (building) {
          building.currentChickenCount = Math.max(0, building.currentChickenCount - prod.dailyMortality);
          await building.save({ session });
        }
      }
      break;
    }

    case VERIFICATION_ENTITY_TYPES.MANDAL_SALE: {
      const sale = await MandalSale.findById(verification.entityId).session(session);
      if (!sale) throw new AppError(404, 'Mandal sale not found');
      if (sale.isCancelled) throw new AppError(400, 'Cancelled sale cannot be approved');
      if (sale.verificationStatus === VERIFICATION_STATUS.APPROVED && sale.stockPosted) return;

      sale.verificationStatus = VERIFICATION_STATUS.APPROVED;
      sale.verifiedBy = verifier._id;
      sale.verifiedAt = now;
      sale.stockPosted = true;
      await sale.save({ session });

      await postEggStockMovement(
        {
          date: sale.saleDate,
          movementType: STOCK_MOVEMENT_TYPES.SALE_MANDAL,
          eggCategory: sale.eggCategory,
          quantityDeducted: sale.quantity,
          referenceType: 'MandalSale',
          referenceId: sale._id,
          idempotencyKey: `MANDAL_SALE:${sale._id}:SALE_MANDAL`,
          userId: verifier._id,
          approvalReference: verification._id,
          remarks: `Approved Mandal Sale ${sale.invoiceNumber}`,
        },
        session
      );
      break;
    }

    case VERIFICATION_ENTITY_TYPES.DIRECT_SALE: {
      const sale = await DirectSale.findById(verification.entityId).session(session);
      if (!sale) throw new AppError(404, 'Direct sale not found');
      if (sale.isCancelled) throw new AppError(400, 'Cancelled sale cannot be approved');
      if (sale.verificationStatus === VERIFICATION_STATUS.APPROVED && sale.stockPosted) return;

      sale.verificationStatus = VERIFICATION_STATUS.APPROVED;
      sale.verifiedBy = verifier._id;
      sale.verifiedAt = now;
      sale.stockPosted = true;
      await sale.save({ session });

      await postEggStockMovement(
        {
          date: sale.saleDate,
          movementType: STOCK_MOVEMENT_TYPES.SALE_DIRECT,
          eggCategory: sale.eggCategory,
          quantityDeducted: sale.quantity,
          referenceType: 'DirectSale',
          referenceId: sale._id,
          idempotencyKey: `DIRECT_SALE:${sale._id}:SALE_DIRECT`,
          userId: verifier._id,
          approvalReference: verification._id,
          remarks: `Approved Direct Sale ${sale.invoiceNumber}`,
        },
        session
      );
      break;
    }

    case VERIFICATION_ENTITY_TYPES.SALES_RETURN: {
      const ret = await SalesReturn.findById(verification.entityId).session(session);
      if (!ret) throw new AppError(404, 'Sales return not found');
      if (ret.verificationStatus === VERIFICATION_STATUS.APPROVED && ret.stockPosted) return;

      ret.verificationStatus = VERIFICATION_STATUS.APPROVED;
      ret.verifiedBy = verifier._id;
      ret.verifiedAt = now;
      ret.stockPosted = true;
      await ret.save({ session });

      await postEggStockMovement(
        {
          date: ret.returnDate,
          movementType: STOCK_MOVEMENT_TYPES.RETURN_APPROVED,
          eggCategory: ret.eggCategory,
          quantityAdded: ret.quantity,
          referenceType: 'SalesReturn',
          referenceId: ret._id,
          idempotencyKey: `SALES_RETURN:${ret._id}:RETURN_APPROVED`,
          userId: verifier._id,
          approvalReference: verification._id,
          remarks: `Approved Sales Return ${ret.returnNumber}`,
        },
        session
      );
      break;
    }

    default:
      throw new AppError(400, `Unsupported verification entity type: ${verification.entityType}`);
  }
};

const updateEntityStatusOnReject = async (verification, verifier, status, reason, session) => {
  const now = new Date();

  switch (verification.entityType) {
    case VERIFICATION_ENTITY_TYPES.CHICK_MORTALITY: {
      const batch = await ChickBatch.findById(verification.entityId).session(session);
      if (batch) {
        const entry = batch.mortalityEntries.id(verification.subEntityId);
        if (entry) {
          entry.status = status;
          entry.verifiedBy = verifier._id;
          entry.verifiedAt = now;
          entry.rejectionReason = reason;
          await batch.save({ session });
        }
      }
      break;
    }
    case VERIFICATION_ENTITY_TYPES.GROWER_MORTALITY: {
      const batch = await GrowerBatch.findById(verification.entityId).session(session);
      if (batch) {
        const entry = batch.mortalityEntries.id(verification.subEntityId);
        if (entry) {
          entry.status = status;
          entry.verifiedBy = verifier._id;
          entry.verifiedAt = now;
          entry.rejectionReason = reason;
          await batch.save({ session });
        }
      }
      break;
    }
    case VERIFICATION_ENTITY_TYPES.LAYER_MORTALITY: {
      const alloc = await LayerAllocation.findById(verification.entityId).session(session);
      if (alloc) {
        const entry = alloc.mortalityEntries.id(verification.subEntityId);
        if (entry) {
          entry.status = status;
          entry.verifiedBy = verifier._id;
          entry.verifiedAt = now;
          entry.rejectionReason = reason;
          await alloc.save({ session });
        }
      }
      break;
    }
    case VERIFICATION_ENTITY_TYPES.EGG_PRODUCTION:
    case VERIFICATION_ENTITY_TYPES.DAILY_LAYER_ENTRY: {
      await EggProduction.findByIdAndUpdate(
        verification.entityId,
        { verificationStatus: status, verifiedBy: verifier._id, verifiedAt: now, rejectionReason: reason },
        { session }
      );
      break;
    }
    case VERIFICATION_ENTITY_TYPES.MANDAL_SALE: {
      await MandalSale.findByIdAndUpdate(
        verification.entityId,
        { verificationStatus: status, verifiedBy: verifier._id, verifiedAt: now, rejectionReason: reason },
        { session }
      );
      break;
    }
    case VERIFICATION_ENTITY_TYPES.DIRECT_SALE: {
      await DirectSale.findByIdAndUpdate(
        verification.entityId,
        { verificationStatus: status, verifiedBy: verifier._id, verifiedAt: now, rejectionReason: reason },
        { session }
      );
      break;
    }
    case VERIFICATION_ENTITY_TYPES.SALES_RETURN: {
      await SalesReturn.findByIdAndUpdate(
        verification.entityId,
        { verificationStatus: status, verifiedBy: verifier._id, verifiedAt: now, rejectionReason: reason },
        { session }
      );
      break;
    }
    default:
      break;
  }
};

const approveVerification = async (id, { remarks } = {}, verifier, req) => {
  return runInTransaction(async (session) => {
    const verification = await StockVerification.findById(id).session(session);
    if (!verification) throw new AppError(404, 'Verification record not found');

    assertNotSelfApproval(verification.submittedBy, verifier, 'approve');

    if (verification.status === VERIFICATION_STATUS.APPROVED) {
      return {
        alreadyApproved: true,
        verification,
      };
    }

    if (verification.status !== VERIFICATION_STATUS.PENDING) {
      throw new AppError(
        400,
        `Only "${VERIFICATION_STATUS.PENDING}" entries can be approved. Current status: "${verification.status}".`
      );
    }

    await finalizeEntityOnApproval(verification, verifier, session);

    const now = new Date();
    verification.status = VERIFICATION_STATUS.APPROVED;
    verification.verifier = verifier._id;
    verification.verifiedAt = now;
    verification.finalizedAt = now;
    verification.rejectionReason = null;
    verification.history.push({
      status: VERIFICATION_STATUS.APPROVED,
      action: 'APPROVED',
      actor: verifier._id,
      remarks,
      timestamp: now,
    });
    await verification.save({ session });

    await logAudit(
      {
        userId: verifier._id,
        action: 'STOCK_VERIFICATION_APPROVED',
        entityType: 'StockVerification',
        entityId: verification._id,
        newValues: {
          verificationNumber: verification.verificationNumber,
          entityType: verification.entityType,
          entityId: verification.entityId,
          status: VERIFICATION_STATUS.APPROVED,
          remarks,
        },
        remarks,
        req,
      },
      session
    );

    return {
      alreadyApproved: false,
      verification,
    };
  });
};

const rejectVerification = async (id, { reason, status = VERIFICATION_STATUS.REJECTED }, verifier, req) => {
  return runInTransaction(async (session) => {
    const verification = await StockVerification.findById(id).session(session);
    if (!verification) throw new AppError(404, 'Verification record not found');

    assertNotSelfApproval(verification.submittedBy, verifier, 'reject');

    if (verification.status === VERIFICATION_STATUS.APPROVED) {
      throw new AppError(400, 'Finalized approved entries cannot be rejected');
    }

    if (
      verification.status !== VERIFICATION_STATUS.PENDING &&
      verification.status !== VERIFICATION_STATUS.CORRECTION_REQUIRED
    ) {
      throw new AppError(400, `Cannot reject entry in status "${verification.status}"`);
    }

    await updateEntityStatusOnReject(verification, verifier, status, reason, session);

    const now = new Date();
    verification.status = status;
    verification.verifier = verifier._id;
    verification.verifiedAt = now;
    verification.rejectionReason = reason;
    verification.history.push({
      status,
      action: status === VERIFICATION_STATUS.CORRECTION_REQUIRED ? 'CORRECTION_REQUESTED' : 'REJECTED',
      actor: verifier._id,
      remarks: reason,
      timestamp: now,
    });
    await verification.save({ session });

    await logAudit(
      {
        userId: verifier._id,
        action: 'STOCK_VERIFICATION_REJECTED',
        entityType: 'StockVerification',
        entityId: verification._id,
        newValues: {
          verificationNumber: verification.verificationNumber,
          status,
          reason,
        },
        remarks: reason,
        req,
      },
      session
    );

    return verification;
  });
};

const resubmitVerification = async (id, { remarks, updatedCount, updatedEggCounts } = {}, actor, req) => {
  return runInTransaction(async (session) => {
    const verification = await StockVerification.findById(id).session(session);
    if (!verification) throw new AppError(404, 'Verification record not found');

    if (
      verification.status !== VERIFICATION_STATUS.REJECTED &&
      verification.status !== VERIFICATION_STATUS.CORRECTION_REQUIRED &&
      verification.status !== VERIFICATION_STATUS.DRAFT
    ) {
      throw new AppError(400, `Entry in status "${verification.status}" cannot be resubmitted`);
    }

    if (
      (verification.entityType === VERIFICATION_ENTITY_TYPES.EGG_PRODUCTION ||
        verification.entityType === VERIFICATION_ENTITY_TYPES.DAILY_LAYER_ENTRY) &&
      updatedEggCounts
    ) {
      const prod = await EggProduction.findById(verification.entityId).session(session);
      if (!prod) throw new AppError(404, 'Egg production record not found');
      if (updatedEggCounts.singleYolkCount !== undefined) prod.singleYolkCount = updatedEggCounts.singleYolkCount;
      if (updatedEggCounts.doubleYolkCount !== undefined) prod.doubleYolkCount = updatedEggCounts.doubleYolkCount;
      if (updatedEggCounts.crackedEggCount !== undefined) prod.crackedEggCount = updatedEggCounts.crackedEggCount;
      if (updatedEggCounts.rottenEggCount !== undefined) prod.rottenEggCount = updatedEggCounts.rottenEggCount;
      prod.saleableCount = prod.singleYolkCount + prod.doubleYolkCount + prod.crackedEggCount;
      prod.totalCount = prod.saleableCount + prod.rottenEggCount;
      prod.verificationStatus = VERIFICATION_STATUS.PENDING;
      prod.rejectionReason = undefined;
      prod.submittedBy = actor._id;
      await prod.save({ session });
      verification.summary = { ...verification.summary, totalCount: prod.totalCount, saleableCount: prod.saleableCount };
    } else if (verification.entityType === VERIFICATION_ENTITY_TYPES.CHICK_MORTALITY) {
      const batch = await ChickBatch.findById(verification.entityId).session(session);
      const entry = batch?.mortalityEntries.id(verification.subEntityId);
      if (!entry) throw new AppError(404, 'Mortality entry not found');
      if (updatedCount !== undefined) entry.count = updatedCount;
      entry.status = VERIFICATION_STATUS.PENDING;
      entry.rejectionReason = undefined;
      entry.submittedBy = actor._id;
      await batch.save({ session });
    } else if (verification.entityType === VERIFICATION_ENTITY_TYPES.GROWER_MORTALITY) {
      const batch = await GrowerBatch.findById(verification.entityId).session(session);
      const entry = batch?.mortalityEntries.id(verification.subEntityId);
      if (!entry) throw new AppError(404, 'Mortality entry not found');
      if (updatedCount !== undefined) entry.count = updatedCount;
      entry.status = VERIFICATION_STATUS.PENDING;
      entry.rejectionReason = undefined;
      entry.submittedBy = actor._id;
      await batch.save({ session });
    } else if (verification.entityType === VERIFICATION_ENTITY_TYPES.LAYER_MORTALITY) {
      const alloc = await LayerAllocation.findById(verification.entityId).session(session);
      const entry = alloc?.mortalityEntries.id(verification.subEntityId);
      if (!entry) throw new AppError(404, 'Mortality entry not found');
      if (updatedCount !== undefined) entry.count = updatedCount;
      entry.status = VERIFICATION_STATUS.PENDING;
      entry.rejectionReason = undefined;
      entry.submittedBy = actor._id;
      await alloc.save({ session });
    } else if (verification.entityType === VERIFICATION_ENTITY_TYPES.MANDAL_SALE) {
      await MandalSale.findByIdAndUpdate(
        verification.entityId,
        { verificationStatus: VERIFICATION_STATUS.PENDING, rejectionReason: null, submittedBy: actor._id },
        { session }
      );
    } else if (verification.entityType === VERIFICATION_ENTITY_TYPES.DIRECT_SALE) {
      await DirectSale.findByIdAndUpdate(
        verification.entityId,
        { verificationStatus: VERIFICATION_STATUS.PENDING, rejectionReason: null, submittedBy: actor._id },
        { session }
      );
    } else if (verification.entityType === VERIFICATION_ENTITY_TYPES.SALES_RETURN) {
      await SalesReturn.findByIdAndUpdate(
        verification.entityId,
        { verificationStatus: VERIFICATION_STATUS.PENDING, rejectionReason: null, submittedBy: actor._id },
        { session }
      );
    }

    const now = new Date();
    verification.status = VERIFICATION_STATUS.PENDING;
    verification.submittedBy = actor._id;
    verification.submittedAt = now;
    verification.rejectionReason = null;
    verification.history.push({
      status: VERIFICATION_STATUS.PENDING,
      action: 'RESUBMITTED',
      actor: actor._id,
      remarks,
      timestamp: now,
    });
    await verification.save({ session });

    await logAudit(
      {
        userId: actor._id,
        action: 'STOCK_VERIFICATION_RESUBMITTED',
        entityType: 'StockVerification',
        entityId: verification._id,
        newValues: { status: VERIFICATION_STATUS.PENDING, remarks },
        remarks,
        req,
      },
      session
    );

    return verification;
  });
};

module.exports = {
  createVerificationEntry,
  listPendingVerifications,
  listVerificationHistory,
  getVerificationById,
  submitDraftForVerification,
  approveVerification,
  rejectVerification,
  resubmitVerification,
};
