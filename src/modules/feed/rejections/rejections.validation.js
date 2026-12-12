const { z } = require('zod');
const { REJECTION_DECISION } = require('../../../constants/enums');
const { objectIdSchema, paginationQuerySchema } = require('../../../validators/common');

const decideRejectionSchema = z
  .object({
    decision: z.enum([
      REJECTION_DECISION.RETURN_TO_SUPPLIER,
      REJECTION_DECISION.ACCEPT_WITH_REBATE,
    ]),
    negotiatedRebate: z.number().min(0).optional(),
    negotiationRemarks: z.string().trim().min(3).max(500),
  })
  .refine(
    (d) => d.decision !== REJECTION_DECISION.ACCEPT_WITH_REBATE || d.negotiatedRebate !== undefined,
    {
      message: 'negotiatedRebate is required when accepting with rebate',
      path: ['negotiatedRebate'],
    }
  );

const listRejectionQuerySchema = paginationQuerySchema.extend({
  decision: z.enum(Object.values(REJECTION_DECISION)).optional(),
  supplier: objectIdSchema.optional(),
});

module.exports = {
  decideRejectionSchema,
  listRejectionQuerySchema,
};
