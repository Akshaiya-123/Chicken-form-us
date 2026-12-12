const { z } = require('zod');
const { SALEABLE_EGG_CATEGORIES, PAYMENT_METHODS, PAYMENT_STATUS, VERIFICATION_STATUS } = require('../../../constants/enums');
const { objectIdSchema, paginationQuerySchema } = require('../../../validators/common');

const createDirectSaleSchema = z.object({
  customer: objectIdSchema,
  saleDate: z.coerce.date(),
  eggCategory: z.enum(SALEABLE_EGG_CATEGORIES),
  quantity: z.number().int().min(1),
  rate: z.number().min(0),
  initialPaidAmount: z.number().min(0).optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  paymentReference: z.string().trim().max(100).optional(),
  notes: z.string().trim().max(500).optional(),
  submitForVerification: z.boolean().optional(),
});

const updateDirectSaleSchema = z.object({
  saleDate: z.coerce.date().optional(),
  eggCategory: z.enum(SALEABLE_EGG_CATEGORIES).optional(),
  quantity: z.number().int().min(1).optional(),
  rate: z.number().min(0).optional(),
  notes: z.string().trim().max(500).optional(),
});

const cancelDirectSaleSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

const listDirectSalesQuerySchema = paginationQuerySchema.extend({
  customer: objectIdSchema.optional(),
  paymentStatus: z.enum(Object.values(PAYMENT_STATUS)).optional(),
  verificationStatus: z.enum(Object.values(VERIFICATION_STATUS)).optional(),
  isCancelled: z.enum(['true', 'false']).optional(),
});

module.exports = {
  createDirectSaleSchema,
  updateDirectSaleSchema,
  cancelDirectSaleSchema,
  listDirectSalesQuerySchema,
};
