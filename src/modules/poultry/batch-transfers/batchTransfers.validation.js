const { z } = require('zod');
const { objectIdSchema } = require('../../../validators/common');

const splitDestinationInputSchema = z
  .object({
    subBatchCode: z.string().trim().min(2).max(60).optional(),
    targetLayerBuildingId: objectIdSchema.optional(),
    layerId: objectIdSchema.optional(),
    quantity: z.coerce.number().int().min(1),
  })
  .superRefine((item, ctx) => {
    if (!item.targetLayerBuildingId && !item.layerId) {
      ctx.addIssue({
        code: 'custom',
        path: ['targetLayerBuildingId'],
        message: 'Target layer building ID is required',
      });
    }
  })
  .transform((item) => ({
    subBatchCode: item.subBatchCode,
    targetLayerBuildingId: item.targetLayerBuildingId || item.layerId,
    quantity: item.quantity,
  }));

const splitTransferSchema = z
  .object({
    growerBatchId: objectIdSchema.optional(),
    sourceGrowerBatchId: objectIdSchema.optional(),
    transferDate: z.coerce.date(),
    idempotencyKey: z.string().trim().min(4).max(120).optional(),
    remarks: z.string().trim().max(500).optional(),
    splits: z.array(splitDestinationInputSchema).min(1).optional(),
    allocations: z.array(splitDestinationInputSchema).min(1).optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.growerBatchId && !data.sourceGrowerBatchId) {
      ctx.addIssue({ code: 'custom', path: ['growerBatchId'], message: 'Source grower batch ID is required' });
    }
    if (!data.splits && !data.allocations) {
      ctx.addIssue({ code: 'custom', path: ['splits'], message: 'At least one split allocation is required' });
    }
  })
  .transform((data) => ({
    growerBatchId: data.growerBatchId || data.sourceGrowerBatchId,
    transferDate: data.transferDate,
    idempotencyKey: data.idempotencyKey,
    remarks: data.remarks,
    splits: data.splits || data.allocations,
  }));

module.exports = {
  splitTransferSchema,
};
