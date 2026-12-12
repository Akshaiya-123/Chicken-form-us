const { z } = require('zod');
const { QUALITY_STATUS } = require('../../../constants/enums');
const { objectIdSchema, paginationQuerySchema } = require('../../../validators/common');

const createQualityCheckSchema = z.object({
  purchase: objectIdSchema,
  qualityStatus: z.enum([QUALITY_STATUS.APPROVED, QUALITY_STATUS.REJECTED]),
  inspectionNotes: z.string().trim().max(500).optional(),
  inspectionDate: z.coerce.date().optional(),
});

const purchaseQualityCheckSchema = createQualityCheckSchema.omit({ purchase: true });

const listQualityCheckQuerySchema = paginationQuerySchema.extend({
  qualityStatus: z.enum([QUALITY_STATUS.APPROVED, QUALITY_STATUS.REJECTED]).optional(),
});

module.exports = {
  createQualityCheckSchema,
  purchaseQualityCheckSchema,
  listQualityCheckQuerySchema,
};
