import { useSelector } from 'react-redux';
import { PERMISSION_CATALOG, type PermissionKey } from '@quality-intelligence/shared/tokens';
import type { RootState } from './index';

/**
 * The signed-in user and a permission check for showing or hiding UI. Organisation permissions
 * come with the profile; project permissions come from the selected project's access record.
 * The API enforces every permission itself, so this only decides what to offer.
 */
export function useAuthUser() {
  const token = useSelector((state: RootState) => state.auth.token);
  const user = useSelector((state: RootState) => state.auth.user);
  const isRestoring = useSelector((state: RootState) => state.auth.isRestoring);
  const projectId = useSelector((state: RootState) => state.projectContext.projectId);
  const projectAccess = useSelector((state: RootState) => state.projectAccess.access);

  const isLoggedIn = token !== null;
  const displayName = user?.firstName.trim() || user?.email || '';
  const access = projectAccess && projectAccess.projectId === projectId ? projectAccess : null;

  const can = (permission: PermissionKey) => {
    if (!user) return false;
    if (PERMISSION_CATALOG[permission].scope === 'organization') {
      return user.permissions.includes(permission);
    }
    return Boolean(access?.permissions.includes(permission));
  };

  return { isLoggedIn, isRestoring, displayName, user, token, can, projectAccess: access };
}
