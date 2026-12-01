import { AUDIT_API_ROUTES } from '@quality-intelligence/shared/tokens';
import { auditLogPageSchema } from '@quality-intelligence/shared/types';
import type { AuditListQuery, AuditLogPage } from '@quality-intelligence/shared/types';
import { authFetchJson } from './authorized-fetch';

export const auditLogsQueryKey = (query: AuditListQuery) => ['audit-logs', query] as const;

export async function listAuditLogs(query: AuditListQuery): Promise<AuditLogPage> {
  const params = new URLSearchParams(
    Object.entries(query)
      .filter((entry) => entry[1] !== undefined)
      .map(([key, value]) => [key, String(value)]),
  ).toString();
  return auditLogPageSchema.parse(await authFetchJson(`${AUDIT_API_ROUTES.list}?${params}`));
}
