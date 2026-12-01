import { ENVIRONMENT_LABELS, SELECT_PROJECT_ROUTE } from '@quality-intelligence/shared/tokens';
import {
  expect,
  expectNoA11yViolations,
  messages,
  signIn,
  test,
  uniqueName,
} from '../support/fixtures';

test.describe('projects and roles', () => {
  test('an admin creates a project, opens it and deletes it', async ({ page }) => {
    const name = uniqueName('Created');
    await signIn(page);
    await expectNoA11yViolations(page);

    await page.getByRole('button', { name: messages.projects.newProject }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel(messages.projects.nameLabel).fill(name);
    await dialog.getByLabel(messages.projects.domainLabel).fill('signatech.com');
    await expect(dialog.getByLabel(messages.projects.baseUrlLabel)).toHaveValue(
      'https://dev.signatech.com',
    );
    await expectNoA11yViolations(page);
    await dialog.getByRole('button', { name: messages.projects.createProject }).click();

    const card = page.getByRole('article', { name });
    await expect(card).toBeVisible();
    await card.getByRole('button', { name: /dev\.signatech\.com/ }).click();
    await expect(
      page.getByLabel(messages.layout.environmentBadge(ENVIRONMENT_LABELS.dev)),
    ).toBeVisible();

    await page.goto(SELECT_PROJECT_ROUTE);
    await page
      .getByRole('article', { name })
      .getByRole('button', { name: messages.projects.deleteProject })
      .click();
    const confirm = page.getByRole('dialog');
    await confirm.getByLabel(messages.common.typeToConfirm(name)).fill(name);
    await confirm.getByRole('button', { name: messages.common.delete }).click();

    await expect(page.getByRole('article', { name })).toBeHidden();
    await expect(page.getByText(messages.toasts.deleted)).toBeVisible();
  });

  test('rejects an invalid project form without closing it', async ({ page }) => {
    await signIn(page);
    await page.getByRole('button', { name: messages.projects.newProject }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: messages.projects.createProject }).click();

    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel(messages.projects.nameLabel)).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  test('a tester cannot create, edit or delete projects', async ({ page, seeder }) => {
    const project = await seeder.createProject(uniqueName('Readonly'));
    await signIn(page, 'tester');

    const card = page.getByRole('article', { name: project.name });
    await expect(card).toBeVisible();
    await expect(page.getByRole('button', { name: messages.projects.newProject })).toBeHidden();
    await expect(card.getByRole('button', { name: messages.projects.editProject })).toBeHidden();
    await expect(card.getByRole('button', { name: messages.projects.deleteProject })).toBeHidden();
  });
});
