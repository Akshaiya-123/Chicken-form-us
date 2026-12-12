const { z } = require('zod');
const { objectIdSchema, paginationQuerySchema } = require('../../../validators/common');
const { PURCHASE_STATUS, QUALITY_STATUS, PAYMENT_STATUS } = require('../../../constants/enums');

const purchaseItemSchema = z.object({
  rawMaterial: objectIdSchema,
  quantity: z.number().positive(),
  unit: z.string().trim().max(30).optional(),
  rate: z.number().min(0),
});

const createPurchaseSchema = z.object({
  supplier: objectIdSchema,
  purchaseDate: z.coerce.date(),
  items: z.array(purchaseItemSchema).min(1),
  truckNumber: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(500).optional(),
  isDraft: z.boolean().optional(),
});

const updatePurchaseSchema = z.object({
  supplier: objectIdSchema.optional(),
  purchaseDate: z.coerce.date().optional(),
  items: z.array(purchaseItemSchema).min(1).optional(),
  truckNumber: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(500).optional(),
});

const listPurchaseQuerySchema = paginationQuerySchema.extend({
  supplier: objectIdSchema.optional(),
  status: z.enum(Object.values(PURCHASE_STATUS)).optional(),
  qualityStatus: z.enum(Object.values(QUALITY_STATUS)).optional(),
  paymentStatus: z.enum(Object.values(PAYMENT_STATUS)).optional(),
});

module.exports = {
  createPurchaseSchema,
  updatePurchaseSchema,
  listPurchaseQuerySchema,
};
