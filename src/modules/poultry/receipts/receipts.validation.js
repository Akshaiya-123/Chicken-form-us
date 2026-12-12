const { z } = require('zod');
const { PAYMENT_METHODS } = require('../../../constants/enums');
const { objectIdSchema, paginationQuerySchema } = require('../../../validators/common');

const createReceiptSchema = z.object({
  saleChannel: z.enum(['MANDAL', 'DIRECT']),
  mandalSale: objectIdSchema.optional(),
  directSale: objectIdSchema.optional(),
  receiptDate: z.coerce.date(),
  amount: z.number().positive(),
  paymentMethod: z.enum(PAYMENT_METHODS),
  referenceNumber: z.string().trim().max(100).optional(),
  notes: z.string().trim().max(500).optional(),
});

const listReceiptsQuerySchema = paginationQuerySchema.extend({
  customer: objectIdSchema.optional(),
  saleChannel: z.enum(['MANDAL', 'DIRECT']).optional(),
});

const customerIdParamSchema = z.object({
  customerId: objectIdSchema,
});

module.exports = {
  createReceiptSchema,
  listReceiptsQuerySchema,
  customerIdParamSchema,
};
