const { z } = require('zod');
const { SALEABLE_EGG_CATEGORIES, STOCK_MOVEMENT_TYPES } = require('../../../constants/enums');
const { paginationQuerySchema } = require('../../../validators/common');

const reverseProductivitySchema = z.object({
  date: z.coerce.date(),
  physicalClosingStock: z.number().int().min(0),
  notes: z.string().trim().max(500).optional(),
});

const adjustStockSchema = z.object({
  date: z.coerce.date(),
  eggCategory: z.enum(SALEABLE_EGG_CATEGORIES),
  quantity: z.number().int().min(1),
  direction: z.enum(['add', 'deduct']),
  reason: z.string().trim().min(3).max(500),
});

const ledgerQuerySchema = paginationQuerySchema.extend({
  domain: z.enum(['EGG', 'RAW_MATERIAL', 'MEDICINE', 'FINISHED_FEED']).optional(),
  movementType: z.enum(Object.values(STOCK_MOVEMENT_TYPES)).optional(),
  referenceType: z.string().trim().optional(),
});

module.exports = {
  reverseProductivitySchema,
  adjustStockSchema,
  ledgerQuerySchema,
};
