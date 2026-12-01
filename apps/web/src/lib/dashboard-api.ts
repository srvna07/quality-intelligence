import { DASHBOARD_API_ROUTES } from '@quality-intelligence/shared/tokens';
import { dashboardSummarySchema, type DashboardSummary } from '@quality-intelligence/shared/types';
import { authFetchJson } from './authorized-fetch';

export const dashboardQueryKey = (projectId: string | null) => ['dashboard', projectId] as const;

export async function getDashboardSummary(): Promise<DashboardSummary> {
  return dashboardSummarySchema.parse(await authFetchJson(DASHBOARD_API_ROUTES.summary));
}
