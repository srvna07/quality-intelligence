import { z } from 'zod';
import { AUDIT_PAGE_SIZE, HEALTH_STATUSES } from '../tokens/audit';

export const auditLogSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid().nullable(),
  userEmail: z.string().nullable(),
  projectId: z.string().uuid().nullable(),
  action: z.string(),
  method: z.string(),
  route: z.string(),
  entityId: z.string().nullable(),
  statusCode: z.number().int(),
  requestId: z.string(),
  details: z.unknown().nullable(),
  createdAt: z.coerce.date(),
});
export type AuditLog = z.infer<typeof auditLogSchema>;

export const auditLogPageSchema = z.object({
  items: z.array(auditLogSchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
});
export type AuditLogPage = z.infer<typeof auditLogPageSchema>;

export const auditListQuerySchema = z.object({
  projectId: z.string().uuid().optional(),
  userId: z.string().uuid().optional(),
  entityId: z.string().uuid().optional(),
  action: z.string().trim().max(120).optional(),
  deniedOnly: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(200).default(AUDIT_PAGE_SIZE),
});
export type AuditListQuery = z.input<typeof auditListQuerySchema>;

export const healthStatusSchema = z.enum(HEALTH_STATUSES);
export const readinessSchema = z.object({
  status: healthStatusSchema,
  checks: z.record(z.string(), healthStatusSchema),
});
export type Readiness = z.infer<typeof readinessSchema>;
