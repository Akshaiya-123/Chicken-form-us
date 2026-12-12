const { z } = require('zod');
const { VERIFICATION_ENTITY_TYPES, VERIFICATION_STATUS } = require('../../../constants/enums');
const { objectIdSchema, paginationQuerySchema } = require('../../../validators/common');

const submitVerificationSchema = z.object({
  entityType: z.enum(Object.values(VERIFICATION_ENTITY_TYPES)),
  entityId: objectIdSchema,
  subEntityId: objectIdSchema.optional(),
});

const approveVerificationSchema = z.object({
  remarks: z.string().trim().max(500).optional(),
});

const rejectVerificationSchema = z.object({
  reason: z.string().trim().min(3).max(500),
  status: z
    .enum([VERIFICATION_STATUS.REJECTED, VERIFICATION_STATUS.CORRECTION_REQUIRED])
    .default(VERIFICATION_STATUS.REJECTED),
});

const resubmitVerificationSchema = z.object({
  remarks: z.string().trim().max(500).optional(),
  updatedCount: z.number().int().min(1).optional(),
  updatedEggCounts: z
    .object({
      singleYolkCount: z.number().int().min(0).optional(),
      doubleYolkCount: z.number().int().min(0).optional(),
      crackedEggCount: z.number().int().min(0).optional(),
      rottenEggCount: z.number().int().min(0).optional(),
    })
    .optional(),
});

const listVerificationQuerySchema = paginationQuerySchema.extend({
  entityType: z.enum(Object.values(VERIFICATION_ENTITY_TYPES)).optional(),
  status: z.enum(Object.values(VERIFICATION_STATUS)).optional(),
});

module.exports = {
  submitVerificationSchema,
  approveVerificationSchema,
  rejectVerificationSchema,
  resubmitVerificationSchema,
  listVerificationQuerySchema,
};
