const { z } = require('zod');
const { objectIdSchema } = require('../../../validators/common');

const transferFromChickSchema = z.object({
  chickBatchId: objectIdSchema,
  batchNumber: z.string().trim().min(2).max(50),
  transferDate: z.coerce.date(),
  quantity: z.number().int().min(1),
  henCount: z.number().int().min(0).optional(),
  cockCount: z.number().int().min(0).optional(),
  idempotencyKey: z.string().trim().min(4).max(120).optional(),
  notes: z.string().trim().max(500).optional(),
});

const categorizeGrowerSchema = z.object({
  henCount: z.number().int().min(0),
  cockCount: z.number().int().min(0),
  notes: z.string().trim().max(500).optional(),
});

const growerMortalitySchema = z.object({
  date: z.coerce.date(),
  count: z.number().int().min(1),
  birdType: z.enum(['hen', 'cock', 'unclassified']).optional(),
  reason: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(500).optional(),
});

module.exports = {
  transferFromChickSchema,
  categorizeGrowerSchema,
  growerMortalitySchema,
};
