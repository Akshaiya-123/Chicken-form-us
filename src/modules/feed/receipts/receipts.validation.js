const { z } = require('zod');
const { PAYMENT_METHODS } = require('../../../constants/enums');
const { objectIdSchema, paginationQuerySchema } = require('../../../validators/common');

const createSupplierPaymentSchema = z.object({
  purchase: objectIdSchema,
  paymentDate: z.coerce.date(),
  paidAmount: z.number().positive(),
  paymentMethod: z.enum(PAYMENT_METHODS),
  referenceNumber: z.string().trim().max(100).optional(),
  notes: z.string().trim().max(500).optional(),
});

const listSupplierPaymentsQuerySchema = paginationQuerySchema.extend({
  supplier: objectIdSchema.optional(),
  purchase: objectIdSchema.optional(),
});

module.exports = {
  createSupplierPaymentSchema,
  listSupplierPaymentsQuerySchema,
};
