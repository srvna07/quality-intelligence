import { projectsQueryKey } from '../../lib/projects-api';
import { rbacKeys } from '../../lib/rbac-api';
import { useAiAction } from '../../lib/use-ai-action';
import { adminMessages } from '../../config/admin-messages';

/** A change in administration: refreshes every admin view and the project list, then toasts. */
export function useAdminAction<TArgs, TResult>(
  action: (args: TArgs) => Promise<TResult>,
  success: string | ((result: TResult) => string) = adminMessages.saved,
) {
  return useAiAction(action, { invalidate: [rbacKeys.all, projectsQueryKey], success });
}

export const personName = (person: { firstName: string; lastName: string }) =>
  `${person.firstName} ${person.lastName}`.trim();
