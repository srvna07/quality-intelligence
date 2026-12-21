import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  SYSTEM_ORG_ROLES,
  SYSTEM_PROJECT_ROLES,
  type PermissionKey,
} from '@quality-intelligence/shared/tokens';
import { store } from '../store';
import { clearAuth, setAuth } from '../store/slices/auth-slice';
import { setProjectAccess } from '../store/slices/project-access-slice';
import { selectProjectContext } from '../store/slices/project-context-slice';
import { withProviders } from './render';

export const TEST_PROJECT_ID = '00000000-0000-4000-8000-0000000000aa';

/** Test personas: an organisation owner, a QA lead and a QA engineer in the selected project. */
export type TestPersona = 'admin' | 'qa_lead' | 'tester';

const PERSONAS: Record<
  TestPersona,
  {
    orgRole: string;
    org: readonly PermissionKey[];
    project: readonly PermissionKey[];
    projectRole: string;
  }
> = {
  admin: {
    orgRole: 'org-owner',
    org: SYSTEM_ORG_ROLES['org-owner'].permissions,
    project: SYSTEM_PROJECT_ROLES['project-admin'].permissions,
    projectRole: 'project-admin',
  },
  qa_lead: {
    orgRole: 'lead',
    org: ['projects:create', 'employees:view', 'skills:view', 'skills:create', 'skills:edit'],
    project: SYSTEM_PROJECT_ROLES['qa-lead'].permissions,
    projectRole: 'qa-lead',
  },
  tester: {
    orgRole: 'org-member',
    org: SYSTEM_ORG_ROLES['org-member'].permissions,
    project: SYSTEM_PROJECT_ROLES['qa-engineer'].permissions,
    projectRole: 'qa-engineer',
  },
};

/** Renders a page with the Redux store, a fresh query client and a signed-in user. */
export function renderPage(ui: ReactElement, persona: TestPersona = 'admin', initialPath = '/') {
  const { orgRole, org, project, projectRole } = PERSONAS[persona];
  store.dispatch(clearAuth());
  store.dispatch(
    setAuth({
      token: 'test-token',
      user: {
        id: '00000000-0000-4000-8000-0000000000bb',
        email: 'kim@example.com',
        firstName: 'Kim',
        lastName: 'Lee',
        isPlatformAdmin: persona === 'admin',
        organization: {
          id: '00000000-0000-4000-8000-0000000000dd',
          name: 'Acme',
          slug: 'acme',
          logoUrl: null,
        },
        orgRole: { id: '00000000-0000-4000-8000-0000000000ee', key: orgRole, name: orgRole },
        permissions: [...org],
      },
    }),
  );
  store.dispatch(
    selectProjectContext({
      projectId: TEST_PROJECT_ID,
      environmentId: '00000000-0000-4000-8000-0000000000cc',
    }),
  );
  store.dispatch(
    setProjectAccess({
      projectId: TEST_PROJECT_ID,
      role: { id: '00000000-0000-4000-8000-0000000000ff', key: projectRole, name: projectRole },
      viaOrganization: persona === 'admin',
      permissions: [...project],
    }),
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        {withProviders(ui, initialPath)}
      </QueryClientProvider>
    </Provider>,
  );
}
