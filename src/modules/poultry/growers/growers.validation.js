const { z } = require('zod');
const { objectIdSchema } = require('../../../validators/common');

const transferFromChickSchema = z
  .object({
    chickBatchId: objectIdSchema,
    batchNumber: z.string().trim().min(2).max(50).optional(),
    growerBatchCode: z.string().trim().min(2).max(50).optional(),
    transferDate: z.coerce.date(),
    quantity: z.coerce.number().int().min(1).optional(),
    henCount: z.coerce.number().int().min(0).optional(),
    cockCount: z.coerce.number().int().min(0).optional(),
    idempotencyKey: z.string().trim().min(4).max(120).optional(),
    notes: z.string().trim().max(500).optional(),
    remarks: z.string().trim().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.batchNumber && !data.growerBatchCode) {
      ctx.addIssue({ code: 'custom', path: ['growerBatchCode'], message: 'Grower batch number/code is required' });
    }
    const qty = data.quantity ?? (Number(data.henCount || 0) + Number(data.cockCount || 0));
    if (!qty || qty < 1) {
      ctx.addIssue({ code: 'custom', path: ['quantity'], message: 'Total transfer quantity must be at least 1' });
    }
  })
  .transform((data) => {
    const hens = Number(data.henCount || 0);
    const cocks = Number(data.cockCount || 0);
    const quantity = data.quantity ?? hens + cocks;
    return {
      chickBatchId: data.chickBatchId,
      batchNumber: data.batchNumber || data.growerBatchCode,
      transferDate: data.transferDate,
      quantity,
      henCount: hens,
      cockCount: cocks,
      idempotencyKey: data.idempotencyKey,
      notes: data.notes || data.remarks,
    };
  });

const categorizeGrowerSchema = z.object({
  henCount: z.coerce.number().int().min(0),
  cockCount: z.coerce.number().int().min(0),
  notes: z.string().trim().max(500).optional(),
});

const growerMortalitySchema = z
  .object({
    date: z.coerce.date(),
    count: z.coerce.number().int().min(1).optional(),
    henMortality: z.coerce.number().int().min(0).optional(),
    cockMortality: z.coerce.number().int().min(0).optional(),
    birdType: z.enum(['hen', 'cock', 'unclassified']).optional(),
    reason: z.string().trim().max(300).optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .superRefine((data, ctx) => {
    const total = data.count ?? (Number(data.henMortality || 0) + Number(data.cockMortality || 0));
    if (!total || total < 1) {
      ctx.addIssue({ code: 'custom', path: ['count'], message: 'Mortality count must be at least 1' });
    }
  })
  .transform((data) => {
    const henM = Number(data.henMortality || 0);
    const cockM = Number(data.cockMortality || 0);
    const count = data.count ?? henM + cockM;
    let birdType = data.birdType || 'unclassified';
    if (!data.birdType) {
      if (henM > 0 && cockM === 0) birdType = 'hen';
      else if (cockM > 0 && henM === 0) birdType = 'cock';
    }
    return {
      date: data.date,
      count,
      birdType,
      reason: data.reason,
      notes: data.notes,
    };
  });

module.exports = {
  transferFromChickSchema,
  categorizeGrowerSchema,
  growerMortalitySchema,
};
