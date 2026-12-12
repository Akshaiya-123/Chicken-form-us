const { z } = require('zod');
const { objectIdSchema } = require('../../../validators/common');

const createMandalSchema = z.object({
  code: z.string().trim().min(2).max(30),
  name: z.string().trim().min(2).max(120),
  district: z.string().trim().max(100).optional(),
  state: z.string().trim().max(100).optional(),
  status: z.enum(['Active', 'Inactive']).optional(),
  notes: z.string().trim().max(500).optional(),
});

const updateMandalSchema = createMandalSchema.partial();

const assignCustomersSchema = z.object({
  customerIds: z.array(objectIdSchema).min(1),
});

const mandalCustomerParamsSchema = z.object({
  id: objectIdSchema,
  customerId: objectIdSchema,
});

module.exports = {
  createMandalSchema,
  updateMandalSchema,
  assignCustomersSchema,
  mandalCustomerParamsSchema,
};
