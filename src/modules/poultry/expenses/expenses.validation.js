const { z } = require('zod');
const { objectIdSchema, paginationQuerySchema } = require('../../../validators/common');

const createExpenseSchema = z.object({
  domain: z.enum(['POULTRY', 'FEED', 'GENERAL']).optional(),
  category: z.string().trim().min(2).max(100),
  amount: z.number().positive(),
  date: z.coerce.date(),
  description: z.string().trim().min(2).max(500),
  chickBatch: objectIdSchema.optional(),
  growerBatch: objectIdSchema.optional(),
  layerBuilding: objectIdSchema.optional(),
});

const updateExpenseSchema = createExpenseSchema.partial();

const listExpenseQuerySchema = paginationQuerySchema.extend({
  domain: z.enum(['POULTRY', 'FEED', 'GENERAL']).optional(),
  category: z.string().trim().optional(),
  chickBatch: objectIdSchema.optional(),
  growerBatch: objectIdSchema.optional(),
  layerBuilding: objectIdSchema.optional(),
});

module.exports = {
  createExpenseSchema,
  updateExpenseSchema,
  listExpenseQuerySchema,
};
