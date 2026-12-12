const { z } = require('zod');
const { objectIdSchema } = require('../../../validators/common');

const createDoctorSchema = z.object({
  name: z.string().trim().min(2).max(120),
  specialization: z.string().trim().max(120).optional(),
  contactNumber: z.string().trim().min(7).max(20),
  email: z.string().trim().email().optional(),
  registrationNumber: z.string().trim().max(60).optional(),
  clinicAddress: z.string().trim().max(300).optional(),
  status: z.enum(['Active', 'Inactive']).optional(),
});

const updateDoctorSchema = createDoctorSchema.partial();

const addVisitSchema = z.object({
  visitDate: z.coerce.date(),
  purpose: z.string().trim().max(300).optional(),
  diagnosis: z.string().trim().max(500).optional(),
  prescription: z.string().trim().max(500).optional(),
  layerBuilding: objectIdSchema.optional(),
  chickBatch: objectIdSchema.optional(),
  growerBatch: objectIdSchema.optional(),
  consultationFee: z.number().min(0).default(0),
  notes: z.string().trim().max(500).optional(),
});

module.exports = {
  createDoctorSchema,
  updateDoctorSchema,
  addVisitSchema,
};
