const { z } = require('zod');
const { CUSTOMER_TYPES } = require('../../../constants/enums');
const { paginationQuerySchema } = require('../../../validators/common');

const createCustomerSchema = z.object({
  customerCode: z.string().trim().min(2).max(40).optional(),
  name: z.string().trim().min(2).max(150),
  contactNumber: z.string().trim().min(7).max(20),
  email: z.string().trim().email().optional(),
  address: z.string().trim().max(400).optional(),
  gstNumber: z.string().trim().max(30).optional(),
  customerType: z.enum(CUSTOMER_TYPES).default('Direct'),
  status: z.enum(['Active', 'Inactive']).optional(),
  openingBalance: z.number().min(0).optional(),
  notes: z.string().trim().max(500).optional(),
});

const updateCustomerSchema = createCustomerSchema.partial();

const listCustomerQuerySchema = paginationQuerySchema.extend({
  customerType: z.enum(CUSTOMER_TYPES).optional(),
  status: z.enum(['Active', 'Inactive']).optional(),
});

module.exports = {
  createCustomerSchema,
  updateCustomerSchema,
  listCustomerQuerySchema,
};
