const { z } = require('zod');
const { ATTENDANCE_STATUS } = require('../../../constants/enums');
const { objectIdSchema, paginationQuerySchema } = require('../../../validators/common');

const createEmployeeSchema = z.object({
  employeeCode: z.string().trim().min(2).max(40).optional(),
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(20).optional(),
  designation: z.string().trim().min(2).max(100),
  department: z.enum(['Poultry', 'Feed', 'Sales', 'Admin']).optional(),
  joinDate: z.coerce.date().optional(),
  status: z.enum(['Active', 'Inactive']).optional(),
  user: objectIdSchema.optional(),
});

const updateEmployeeSchema = createEmployeeSchema.partial();

const markAttendanceSchema = z
  .object({
    employee: objectIdSchema,
    date: z.coerce.date(),
    status: z.enum(Object.values(ATTENDANCE_STATUS)),
    leaveReason: z.string().trim().max(300).optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .refine((data) => data.status !== ATTENDANCE_STATUS.LEAVE || Boolean(data.leaveReason), {
    message: 'leaveReason is required when status is Leave',
    path: ['leaveReason'],
  });

const attendanceQuerySchema = paginationQuerySchema.extend({
  employee: objectIdSchema.optional(),
  status: z.enum(Object.values(ATTENDANCE_STATUS)).optional(),
});

module.exports = {
  createEmployeeSchema,
  updateEmployeeSchema,
  markAttendanceSchema,
  attendanceQuerySchema,
};
