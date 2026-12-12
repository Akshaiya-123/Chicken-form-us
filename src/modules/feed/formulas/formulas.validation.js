const { z } = require('zod');
const { objectIdSchema, paginationQuerySchema } = require('../../../validators/common');

const ingredientSchema = z.object({
  rawMaterial: objectIdSchema,
  quantityKgPerTonne: z.number().positive(),
});

const createFormulaSchema = z.object({
  formulaCode: z.string().trim().min(2).max(40).optional(),
  formulaName: z.string().trim().min(2).max(150),
  effectiveDate: z.coerce.date(),
  previousFormula: objectIdSchema.optional(),
  ingredients: z.array(ingredientSchema).min(1).optional(),
  notes: z.string().trim().max(500).optional(),
});

const listFormulaQuerySchema = paginationQuerySchema.extend({
  formulaCode: z.string().trim().optional(),
  latestOnly: z.enum(['true', 'false']).optional(),
});

module.exports = {
  createFormulaSchema,
  listFormulaQuerySchema,
};
