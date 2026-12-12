const Doctor = require('./doctor.model');
const AppError = require('../../../utils/AppError');
const { parsePagination, buildPaginationMeta } = require('../../../utils/pagination');
const { logAudit } = require('../../../services/audit.service');

const createDoctor = async (payload, actor, req) => {
  const doctor = await Doctor.create({
    ...payload,
    createdBy: actor._id,
  });

  await logAudit({
    userId: actor._id,
    action: 'DOCTOR_CREATED',
    entityType: 'Doctor',
    entityId: doctor._id,
    newValues: doctor.toObject(),
    req,
  });

  return doctor;
};

const listDoctors = async (query = {}) => {
  const { page, limit, skip, sort } = parsePagination(query);
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.search) {
    const regex = new RegExp(query.search, 'i');
    filter.$or = [{ name: regex }, { specialization: regex }, { contactNumber: regex }];
  }

  const [items, total] = await Promise.all([
    Doctor.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Doctor.countDocuments(filter),
  ]);

  return { items, meta: buildPaginationMeta({ total, page, limit }) };
};

const getDoctorById = async (id) => {
  const doctor = await Doctor.findById(id)
    .populate('visitHistory.layerBuilding', 'code name')
    .populate('visitHistory.chickBatch', 'batchNumber')
    .populate('visitHistory.growerBatch', 'batchNumber')
    .lean();
  if (!doctor) throw new AppError(404, 'Doctor not found');
  return doctor;
};

const updateDoctor = async (id, payload, actor, req) => {
  const doctor = await Doctor.findById(id);
  if (!doctor) throw new AppError(404, 'Doctor not found');

  const prev = doctor.toObject();
  Object.assign(doctor, payload);
  doctor.updatedBy = actor._id;
  await doctor.save();

  await logAudit({
    userId: actor._id,
    action: 'DOCTOR_UPDATED',
    entityType: 'Doctor',
    entityId: doctor._id,
    previousValues: prev,
    newValues: doctor.toObject(),
    req,
  });

  return doctor;
};

const addDoctorVisit = async (id, visitPayload, actor, req) => {
  const doctor = await Doctor.findById(id);
  if (!doctor) throw new AppError(404, 'Doctor not found');

  doctor.visitHistory.push({
    ...visitPayload,
    recordedBy: actor._id,
  });
  doctor.updatedBy = actor._id;
  await doctor.save();

  const addedVisit = doctor.visitHistory[doctor.visitHistory.length - 1];

  await logAudit({
    userId: actor._id,
    action: 'DOCTOR_VISIT_RECORDED',
    entityType: 'Doctor',
    entityId: doctor._id,
    newValues: addedVisit.toObject(),
    req,
  });

  return addedVisit;
};

const getDoctorVisits = async (id) => {
  const doctor = await getDoctorById(id);
  return {
    doctorId: doctor._id,
    name: doctor.name,
    visitHistory: doctor.visitHistory || [],
  };
};

module.exports = {
  createDoctor,
  listDoctors,
  getDoctorById,
  updateDoctor,
  addDoctorVisit,
  getDoctorVisits,
};
