const { z } = require('zod');
const { SALEABLE_EGG_CATEGORIES, PAYMENT_METHODS, PAYMENT_STATUS, VERIFICATION_STATUS } = require('../../../constants/enums');
const { objectIdSchema, paginationQuerySchema } = require('../../../validators/common');

const createMandalSaleSchema = z.object({
  mandal: objectIdSchema,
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

const updateMandalSaleSchema = z.object({
  saleDate: z.coerce.date().optional(),
  eggCategory: z.enum(SALEABLE_EGG_CATEGORIES).optional(),
  quantity: z.number().int().min(1).optional(),
  rate: z.number().min(0).optional(),
  notes: z.string().trim().max(500).optional(),
});

const cancelSaleSchema = z.object({
  reason: z.string().trim().min(3).max(500),
});

const createReturnSchema = z.object({
  mandalSaleId: objectIdSchema,
  returnDate: z.coerce.date(),
  quantity: z.number().int().min(1),
  reason: z.string().trim().min(3).max(500),
});

const listMandalSalesQuerySchema = paginationQuerySchema.extend({
  mandal: objectIdSchema.optional(),
  customer: objectIdSchema.optional(),
  paymentStatus: z.enum(Object.values(PAYMENT_STATUS)).optional(),
  verificationStatus: z.enum(Object.values(VERIFICATION_STATUS)).optional(),
  isCancelled: z.enum(['true', 'false']).optional(),
});

module.exports = {
  createMandalSaleSchema,
  updateMandalSaleSchema,
  cancelSaleSchema,
  createReturnSchema,
  listMandalSalesQuerySchema,
};
