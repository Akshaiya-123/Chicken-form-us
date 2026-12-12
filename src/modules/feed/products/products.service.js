const RawMaterial = require('./rawMaterial.model');
const { calculateNetWeight } = require('../feed.calculator');
const AppError = require('../../../utils/AppError');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { nextCode } = require('../../../services/sequence.service');
const { logAudit } = require('../../../services/audit.service');

const createRawMaterial = async (payload, actor, req) => {
  const code = (payload.code || (await nextCode('rawMaterial', 'RM'))).toUpperCase();
  const existing = await RawMaterial.findOne({ $or: [{ code }, { name: payload.name }] });
  if (existing) throw new AppError(409, 'Raw material with this code or name already exists');

  let lastWeighment;
  if (payload.weighment) {
    const { grossWeight, bagDeduction, netWeight } = calculateNetWeight(payload.weighment);
    lastWeighment = {
      truckNumber: payload.weighment.truckNumber?.toUpperCase(),
      grossWeight,
      bagDeduction,
      netWeight,
      recordedAt: new Date(),
    };
  }

  const product = await RawMaterial.create({
    code,
    name: payload.name,
    category: payload.category,
    suppliers: payload.suppliers || [],
    unit: payload.unit || 'kg',
    currentStock: payload.initialStock || 0,
    reorderLevel: payload.reorderLevel || 0,
    lastPurchaseRate: payload.lastPurchaseRate || 0,
    lastWeighment,
    notes: payload.notes,
    createdBy: actor._id,
  });

  await logAudit({
    userId: actor._id,
    action: 'RAW_MATERIAL_CREATED',
    entityType: 'RawMaterial',
    entityId: product._id,
    newValues: product.toObject(),
    req,
  });

  return product;
};

const listRawMaterials = async (query = {}) => {
  const { page, limit, skip, sort } = parsePagination(query);
  const filter = {};
  if (query.category) filter.category = query.category;
  if (query.status) filter.status = query.status;
  if (query.supplier) filter.suppliers = query.supplier;
  if (query.search) {
    const regex = new RegExp(query.search, 'i');
    filter.$or = [{ name: regex }, { code: regex }, { category: regex }];
  }

  const [items, total] = await Promise.all([
    RawMaterial.find(filter).populate('suppliers', 'supplierCode name').sort(sort).skip(skip).limit(limit).lean(),
    RawMaterial.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const getRawMaterialById = async (id) => {
  const doc = await RawMaterial.findById(id).populate('suppliers', 'supplierCode name contactNumber').lean();
  if (!doc) throw new AppError(404, 'Raw material not found');
  return doc;
};

const updateRawMaterial = async (id, payload, actor, req) => {
  const doc = await RawMaterial.findById(id);
  if (!doc) throw new AppError(404, 'Raw material not found');

  const prev = doc.toObject();
  if (payload.weighment) {
    const { grossWeight, bagDeduction, netWeight } = calculateNetWeight(payload.weighment);
    doc.lastWeighment = {
      truckNumber: payload.weighment.truckNumber?.toUpperCase(),
      grossWeight,
      bagDeduction,
      netWeight,
      recordedAt: new Date(),
    };
  }

  if (payload.name !== undefined) doc.name = payload.name;
  if (payload.category !== undefined) doc.category = payload.category;
  if (payload.suppliers !== undefined) doc.suppliers = payload.suppliers;
  if (payload.unit !== undefined) doc.unit = payload.unit;
  if (payload.reorderLevel !== undefined) doc.reorderLevel = payload.reorderLevel;
  if (payload.lastPurchaseRate !== undefined) doc.lastPurchaseRate = payload.lastPurchaseRate;
  if (payload.status !== undefined) doc.status = payload.status;
  if (payload.notes !== undefined) doc.notes = payload.notes;
  doc.updatedBy = actor._id;
  await doc.save();

  await logAudit({
    userId: actor._id,
    action: 'RAW_MATERIAL_UPDATED',
    entityType: 'RawMaterial',
    entityId: doc._id,
    previousValues: prev,
    newValues: doc.toObject(),
    req,
  });

  return doc;
};

module.exports = {
  createRawMaterial,
  listRawMaterials,
  getRawMaterialById,
  updateRawMaterial,
};
