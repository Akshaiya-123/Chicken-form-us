const { z } = require('zod');
const { objectIdSchema, paginationQuerySchema } = require('../../../validators/common');

const weighmentSnippetSchema = z.object({
  truckNumber: z.string().trim().min(2).max(40).optional(),
  grossWeight: z.number().positive(),
  bagDeduction: z.number().min(0).default(0),
});

const createProductSchema = z.object({
  code: z.string().trim().min(2).max(40).optional(),
  name: z.string().trim().min(2).max(150),
  category: z.string().trim().min(2).max(100),
  suppliers: z.array(objectIdSchema).optional(),
  unit: z.string().trim().min(1).max(30).default('kg'),
  initialStock: z.number().min(0).optional(),
  reorderLevel: z.number().min(0).optional(),
  lastPurchaseRate: z.number().min(0).optional(),
  weighment: weighmentSnippetSchema.optional(),
  notes: z.string().trim().max(500).optional(),
});

const updateProductSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  category: z.string().trim().min(2).max(100).optional(),
  suppliers: z.array(objectIdSchema).optional(),
  unit: z.string().trim().min(1).max(30).optional(),
  reorderLevel: z.number().min(0).optional(),
  lastPurchaseRate: z.number().min(0).optional(),
  weighment: weighmentSnippetSchema.optional(),
  status: z.enum(['Active', 'Inactive']).optional(),
  notes: z.string().trim().max(500).optional(),
});

const listProductsQuerySchema = paginationQuerySchema.extend({
  category: z.string().trim().optional(),
  status: z.enum(['Active', 'Inactive']).optional(),
  supplier: objectIdSchema.optional(),
});

module.exports = {
  createProductSchema,
  updateProductSchema,
  listProductsQuerySchema,
};
