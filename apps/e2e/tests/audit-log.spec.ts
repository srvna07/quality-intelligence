import {
  AUDIT_LOG_ROUTE,
  NAV_LABELS,
  REQUIREMENT_API_ROUTES,
} from '@quality-intelligence/shared/tokens';
import {
  expect,
  expectNoA11yViolations,
  messages,
  navigateTo,
  openProject,
  signIn,
  test,
  uniqueName,
} from '../support/fixtures';
import { adminMessages } from '../../web/src/config/admin-messages';

test.describe('audit log', () => {
  test('an admin sees who changed what in the project', async ({ page, seeder }) => {
    const project = await seeder.createProject(uniqueName('Audited'));
    await seeder.createRequirement(project, uniqueName('Audited story'));
    await signIn(page);
    await openProject(page, project);
    await navigateTo(page, 'auditLog');

    const table = page.getByRole('table', { name: messages.audit.tableLabel });
    await expect(table).toBeVisible();
    await expect(table.getByText(`POST ${REQUIREMENT_API_ROUTES.list}`).first()).toBeVisible();
    await expectNoA11yViolations(page);
  });

  test('a tester has no audit log entry point or access', async ({ page, seeder }) => {
    const project = await seeder.createProject(uniqueName('Hidden audit'));
    await signIn(page, 'tester');
    await openProject(page, project);

    await expect(
      page
        .getByRole('navigation', { name: messages.layout.navigationLabel })
        .getByRole('link', { name: NAV_LABELS.auditLog }),
    ).toBeHidden();
    await page.goto(AUDIT_LOG_ROUTE);
    await expect(page.getByText(adminMessages.noAccess)).toBeVisible();
  });
});
