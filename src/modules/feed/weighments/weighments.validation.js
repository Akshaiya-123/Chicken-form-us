const { z } = require('zod');
const { objectIdSchema, paginationQuerySchema } = require('../../../validators/common');

const createWeighmentSchema = z.object({
  supplier: objectIdSchema.optional(),
  purchase: objectIdSchema,
  truckNumber: z.string().trim().min(2).max(40),
  grossWeight: z.number().positive(),
  bagDeduction: z.number().min(0).default(0),
  weighmentDate: z.coerce.date().optional(),
  notes: z.string().trim().max(500).optional(),
});

const purchaseWeighmentSchema = createWeighmentSchema.omit({ purchase: true });

const listWeighmentQuerySchema = paginationQuerySchema.extend({
  supplier: objectIdSchema.optional(),
  purchase: objectIdSchema.optional(),
});

module.exports = {
  createWeighmentSchema,
  purchaseWeighmentSchema,
  listWeighmentQuerySchema,
};
