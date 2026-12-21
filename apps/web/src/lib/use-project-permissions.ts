import { useQuery } from '@tanstack/react-query';
import type { PermissionKey } from '@quality-intelligence/shared/tokens';
import { getProjectAccess, projectAccessQueryKey } from './projects-api';

/** The signed-in user's permissions in any project (not only the selected one). */
export function useProjectPermissions(projectId: string | null) {
  const { data } = useQuery({
    queryKey: projectAccessQueryKey(projectId ?? ''),
    queryFn: () => getProjectAccess(projectId ?? ''),
    enabled: Boolean(projectId),
    staleTime: 30_000,
  });
  return (permission: PermissionKey) => Boolean(data?.permissions.includes(permission));
}
