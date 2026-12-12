const { z } = require('zod');
const { objectIdSchema, paginationQuerySchema } = require('../../../validators/common');

const createMedicineSchema = z.object({
  code: z.string().trim().min(2).max(40).optional(),
  name: z.string().trim().min(2).max(150),
  category: z.string().trim().min(2).max(100),
  quantity: z.number().min(0).default(0),
  unit: z.string().trim().min(1).max(30).default('units'),
  cost: z.number().min(0),
  supplier: objectIdSchema.optional(),
  expiryDate: z.coerce.date().optional(),
  status: z.enum(['Active', 'Inactive']).optional(),
  notes: z.string().trim().max(500).optional(),
});

const updateMedicineSchema = createMedicineSchema.partial();

const listMedicineQuerySchema = paginationQuerySchema.extend({
  category: z.string().trim().optional(),
  status: z.enum(['Active', 'Inactive']).optional(),
});

module.exports = {
  createMedicineSchema,
  updateMedicineSchema,
  listMedicineQuerySchema,
};
