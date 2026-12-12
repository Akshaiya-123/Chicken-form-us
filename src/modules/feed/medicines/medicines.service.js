const Medicine = require('./medicine.model');
const AppError = require('../../../utils/AppError');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { nextCode } = require('../../../services/sequence.service');
const { logAudit } = require('../../../services/audit.service');

const createMedicine = async (payload, actor, req) => {
  const code = (payload.code || (await nextCode('medicine', 'MED'))).toUpperCase();
  const existing = await Medicine.findOne({ $or: [{ code }, { name: payload.name }] });
  if (existing) throw new AppError(409, 'Medicine with this code or name already exists');

  const med = await Medicine.create({
    ...payload,
    code,
    createdBy: actor._id,
  });

  await logAudit({
    userId: actor._id,
    action: 'MEDICINE_CREATED',
    entityType: 'Medicine',
    entityId: med._id,
    newValues: med.toObject(),
    req,
  });

  return med;
};

const listMedicines = async (query = {}) => {
  const { page, limit, skip, sort } = parsePagination(query);
  const filter = {};
  if (query.category) filter.category = query.category;
  if (query.status) filter.status = query.status;
  if (query.search) {
    const regex = new RegExp(query.search, 'i');
    filter.$or = [{ name: regex }, { code: regex }, { category: regex }];
  }

  const [items, total] = await Promise.all([
    Medicine.find(filter).populate('supplier', 'supplierCode name').sort(sort).skip(skip).limit(limit).lean(),
    Medicine.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const getMedicineById = async (id) => {
  const doc = await Medicine.findById(id).populate('supplier', 'supplierCode name').lean();
  if (!doc) throw new AppError(404, 'Medicine not found');
  return doc;
};

const updateMedicine = async (id, payload, actor, req) => {
  const doc = await Medicine.findById(id);
  if (!doc) throw new AppError(404, 'Medicine not found');

  const prev = doc.toObject();
  Object.assign(doc, payload);
  doc.updatedBy = actor._id;
  await doc.save();

  await logAudit({
    userId: actor._id,
    action: 'MEDICINE_UPDATED',
    entityType: 'Medicine',
    entityId: doc._id,
    previousValues: prev,
    newValues: doc.toObject(),
    req,
  });

  return doc;
};

module.exports = {
  createMedicine,
  listMedicines,
  getMedicineById,
  updateMedicine,
};
