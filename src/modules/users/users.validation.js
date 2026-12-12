const { z } = require('zod');
const { objectIdSchema, paginationQuerySchema } = require('../../validators/common');

const listUsersQuerySchema = paginationQuerySchema.extend({
  isActive: z.enum(['true', 'false']).optional(),
  role: objectIdSchema.optional(),
});

const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  phone: z.string().trim().min(7).max(20).optional(),
  password: z.string().min(8).max(128),
  role: objectIdSchema,
  extraPermissions: z.array(z.string().trim()).optional(),
  deniedPermissions: z.array(z.string().trim()).optional(),
  isActive: z.boolean().optional(),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().optional(),
  phone: z.string().trim().min(7).max(20).optional(),
  role: objectIdSchema.optional(),
  extraPermissions: z.array(z.string().trim()).optional(),
  deniedPermissions: z.array(z.string().trim()).optional(),
  isActive: z.boolean().optional(),
});

const updateStatusSchema = z.object({
  isActive: z.boolean(),
});

module.exports = {
  listUsersQuerySchema,
  createUserSchema,
  updateUserSchema,
  updateStatusSchema,
};
