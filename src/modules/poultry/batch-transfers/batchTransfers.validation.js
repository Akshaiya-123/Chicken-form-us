const { z } = require('zod');
const { objectIdSchema } = require('../../../validators/common');

const splitTransferSchema = z.object({
  growerBatchId: objectIdSchema,
  transferDate: z.coerce.date(),
  idempotencyKey: z.string().trim().min(4).max(120).optional(),
  remarks: z.string().trim().max(500).optional(),
  splits: z
    .array(
      z.object({
        subBatchCode: z.string().trim().min(2).max(60).optional(),
        targetLayerBuildingId: objectIdSchema,
        quantity: z.number().int().min(1),
      })
    )
    .min(1),
});

module.exports = {
  splitTransferSchema,
};
