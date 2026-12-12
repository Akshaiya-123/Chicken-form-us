const { z } = require('zod');
const { objectIdSchema, paginationQuerySchema } = require('../../../validators/common');
const { VERIFICATION_STATUS } = require('../../../constants/enums');

const vaccineInfoSchema = z.object({
  vaccineName: z.string().trim().min(1).max(120),
  quantity: z.number().min(0).optional(),
  nextDueDate: z.coerce.date().optional(),
  notes: z.string().trim().max(300).optional(),
});

const singleProductionSchema = z.object({
  productionDate: z.coerce.date(),
  layerBuilding: objectIdSchema,
  layerAllocation: objectIdSchema.optional(),
  growerBatch: objectIdSchema.optional(),
  singleYolkCount: z.number().int().min(0).default(0),
  doubleYolkCount: z.number().int().min(0).default(0),
  crackedEggCount: z.number().int().min(0).default(0),
  rottenEggCount: z.number().int().min(0).default(0),
  dailyMortality: z.number().int().min(0).default(0),
  feedSuppliedKg: z.number().min(0).default(0),
  vaccineInfo: vaccineInfoSchema.optional(),
  notes: z.string().trim().max(500).optional(),
  submitForVerification: z.boolean().optional(),
});

const consolidatedEntrySchema = z.object({
  productionDate: z.coerce.date(),
  submitForVerification: z.boolean().optional(),
  entries: z
    .array(
      z.object({
        layerBuilding: objectIdSchema,
        layerAllocation: objectIdSchema.optional(),
        growerBatch: objectIdSchema.optional(),
        singleYolkCount: z.number().int().min(0).default(0),
        doubleYolkCount: z.number().int().min(0).default(0),
        crackedEggCount: z.number().int().min(0).default(0),
        rottenEggCount: z.number().int().min(0).default(0),
        dailyMortality: z.number().int().min(0).default(0),
        feedSuppliedKg: z.number().min(0).default(0),
        vaccineInfo: vaccineInfoSchema.optional(),
        notes: z.string().trim().max(500).optional(),
      })
    )
    .min(1),
});

const updateProductionSchema = z.object({
  singleYolkCount: z.number().int().min(0).optional(),
  doubleYolkCount: z.number().int().min(0).optional(),
  crackedEggCount: z.number().int().min(0).optional(),
  rottenEggCount: z.number().int().min(0).optional(),
  dailyMortality: z.number().int().min(0).optional(),
  feedSuppliedKg: z.number().min(0).optional(),
  notes: z.string().trim().max(500).optional(),
});

const listProductionQuerySchema = paginationQuerySchema.extend({
  layerBuilding: objectIdSchema.optional(),
  layerAllocation: objectIdSchema.optional(),
  growerBatch: objectIdSchema.optional(),
  verificationStatus: z.enum(Object.values(VERIFICATION_STATUS)).optional(),
});

module.exports = {
  singleProductionSchema,
  consolidatedEntrySchema,
  updateProductionSchema,
  listProductionQuerySchema,
};
