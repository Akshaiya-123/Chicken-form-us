const { z } = require('zod');
const { objectIdSchema, paginationQuerySchema } = require('../../../validators/common');

const previewProductionSchema = z.object({
  formulaId: objectIdSchema,
  quantityTonnes: z.number().positive(),
});

const createProductionSchema = z.object({
  formulaId: objectIdSchema,
  productionDate: z.coerce.date(),
  quantityTonnes: z.number().positive(),
  idempotencyKey: z.string().trim().min(4).max(120).optional(),
  notes: z.string().trim().max(500).optional(),
});

const listProductionQuerySchema = paginationQuerySchema.extend({
  formulaId: objectIdSchema.optional(),
});

module.exports = {
  previewProductionSchema,
  createProductionSchema,
  listProductionQuerySchema,
};
