const { z } = require('zod');
const { objectIdSchema } = require('../../../validators/common');

const createTripSchema = z.object({
  tripDate: z.coerce.date(),
  vehicleNumber: z.string().trim().min(2).max(40),
  vehicleModel: z.string().trim().max(80).optional(),
  driverName: z.string().trim().max(100).optional(),
  route: z.string().trim().max(200).optional(),
  mandal: objectIdSchema.optional(),
  petrolExpenses: z.number().min(0).default(0),
  allowances: z.number().min(0).default(0),
  salaryEntries: z.number().min(0).default(0),
  otherExpenses: z.number().min(0).default(0),
  notes: z.string().trim().max(500).optional(),
});

const updateTripSchema = createTripSchema.partial();

module.exports = {
  createTripSchema,
  updateTripSchema,
};
