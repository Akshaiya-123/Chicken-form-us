const { z } = require('zod');
const { BATCH_STATUS } = require('../../../constants/enums');

const createChickBatchSchema = z.object({
  batchNumber: z.string().trim().min(2).max(50),
  supplier: z.string().trim().min(2).max(150),
  breed: z.string().trim().max(100).optional(),
  purchaseDate: z.coerce.date(),
  initialQuantity: z.number().int().min(1),
  notes: z.string().trim().max(500).optional(),
});

const updateChickBatchSchema = z.object({
  supplier: z.string().trim().min(2).max(150).optional(),
  breed: z.string().trim().max(100).optional(),
  purchaseDate: z.coerce.date().optional(),
  initialQuantity: z.number().int().min(1).optional(),
  status: z.enum(Object.values(BATCH_STATUS)).optional(),
  notes: z.string().trim().max(500).optional(),
});

const recordMortalitySchema = z.object({
  date: z.coerce.date(),
  count: z.number().int().min(1),
  reason: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(500).optional(),
});

module.exports = {
  createChickBatchSchema,
  updateChickBatchSchema,
  recordMortalitySchema,
};
