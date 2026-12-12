const { z } = require('zod');

const createSupplierSchema = z.object({
  supplierCode: z.string().trim().min(2).max(40).optional(),
  name: z.string().trim().min(2).max(150),
  contactPerson: z.string().trim().max(120).optional(),
  contactNumber: z.string().trim().min(7).max(20),
  email: z.string().trim().email().optional(),
  address: z.string().trim().max(400).optional(),
  gstNumber: z.string().trim().max(30).optional(),
  openingBalance: z.number().min(0).optional(),
  status: z.enum(['Active', 'Inactive']).optional(),
  notes: z.string().trim().max(500).optional(),
});

const updateSupplierSchema = createSupplierSchema.partial();

module.exports = {
  createSupplierSchema,
  updateSupplierSchema,
};
