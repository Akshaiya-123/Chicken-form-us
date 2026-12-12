const { z } = require('zod');

const createRoleSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(300).optional(),
  permissions: z.array(z.string().trim().min(1)).default([]),
  allowSelfApproval: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

const updateRoleSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  slug: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(300).optional(),
  permissions: z.array(z.string().trim().min(1)).optional(),
  allowSelfApproval: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

module.exports = {
  createRoleSchema,
  updateRoleSchema,
};
