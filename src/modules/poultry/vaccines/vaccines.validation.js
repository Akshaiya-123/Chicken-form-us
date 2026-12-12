const { z } = require('zod');
const { objectIdSchema, paginationQuerySchema } = require('../../../validators/common');

const createVaccinationSchema = z.object({
  vaccineName: z.string().trim().min(2).max(120),
  quantity: z.number().min(0),
  unit: z.string().trim().max(30).optional(),
  administrationDate: z.coerce.date(),
  nextDueDate: z.coerce.date().optional(),
  chickBatch: objectIdSchema.optional(),
  growerBatch: objectIdSchema.optional(),
  layerBuilding: objectIdSchema.optional(),
  layerAllocation: objectIdSchema.optional(),
  doctor: objectIdSchema.optional(),
  expense: objectIdSchema.optional(),
  expenseAmount: z.number().min(0).optional(),
  notes: z.string().trim().max(500).optional(),
});

const listVaccinationQuerySchema = paginationQuerySchema.extend({
  chickBatch: objectIdSchema.optional(),
  growerBatch: objectIdSchema.optional(),
  layerBuilding: objectIdSchema.optional(),
  vaccineName: z.string().trim().optional(),
});

module.exports = {
  createVaccinationSchema,
  listVaccinationQuerySchema,
};
