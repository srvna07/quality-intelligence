import { REQUIREMENT_API_ROUTES, REQUIREMENT_MESSAGES } from '@quality-intelligence/shared/tokens';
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

const RETRY_BACKOFF_TIMEOUT_MS = 20_000;

test.describe('requirements', () => {
  test('a tester adds, finds and edits a requirement by hand', async ({ page, seeder }) => {
    const project = await seeder.createProject(uniqueName('Requirements'));
    const other = await seeder.createRequirement(project, uniqueName('Checkout with saved card'));
    const title = uniqueName('Reset a forgotten password');
    await signIn(page, 'tester');
    await openProject(page, project);
    await navigateTo(page, 'requirements');

    await page.getByRole('button', { name: messages.requirements.add }).click();
    const dialog = page.getByRole('dialog', { name: messages.requirements.add });
    await dialog.getByRole('button', { name: messages.common.save }).click();
    await expect(dialog.getByText(REQUIREMENT_MESSAGES.titleRequired)).toBeVisible();
    await expectNoA11yViolations(page);

    await dialog.getByLabel(messages.requirements.titleLabel).fill(title);
    await dialog
      .getByLabel(messages.requirements.criteriaLabel)
      .fill('Given a registered email when I ask for a reset then I get a link');
    await dialog.getByLabel(messages.requirements.tagsLabel).fill('auth');
    await dialog.getByLabel(messages.requirements.tagsLabel).press('Enter');
    await dialog.getByRole('button', { name: messages.common.save }).dblclick();
    await expect(dialog).toBeHidden();
    await expect(page.getByText(title)).toHaveCount(1);

    await page.getByLabel(messages.requirements.searchPlaceholder).fill('forgotten');
    await expect(page.getByText(title)).toBeVisible();
    await expect(page.getByText(other.title)).toBeHidden();
    await page.getByLabel(messages.requirements.searchPlaceholder).fill('no-such-story');
    await expect(page.getByText(messages.requirements.noMatches)).toBeVisible();
    await page.getByLabel(messages.requirements.searchPlaceholder).fill('');

    await page.getByText(title).click();
    const edit = page.getByRole('dialog', { name: messages.requirements.edit });
    await edit.getByLabel(messages.requirements.titleLabel).fill(`${title} (edited)`);
    await edit.getByRole('button', { name: messages.common.save }).click();
    await expect(page.getByText(`${title} (edited)`)).toBeVisible();
    await page.reload();
    await expect(page.getByText(`${title} (edited)`)).toBeVisible();
    await expectNoA11yViolations(page);
  });

  test('recovers from a failed load with Retry', async ({ page, seeder }) => {
    const project = await seeder.createProject(uniqueName('Retry'));
    const requirement = await seeder.createRequirement(project, uniqueName('Survives an outage'));
    let failing = true;
    await page.route(`**${REQUIREMENT_API_ROUTES.list}*`, (route) =>
      failing && route.request().method() === 'GET'
        ? route.fulfill({ status: 503, json: { message: 'Service unavailable' } })
        : route.fallback(),
    );
    await signIn(page);
    await openProject(page, project);
    await navigateTo(page, 'requirements');

    await expect(page.getByText(messages.requirements.loadError)).toBeVisible({
      timeout: RETRY_BACKOFF_TIMEOUT_MS,
    });
    await expectNoA11yViolations(page);
    failing = false;
    await page.getByRole('button', { name: messages.errors.retry, exact: true }).click();

    await expect(page.getByText(requirement.title)).toBeVisible();
    await expect(page.getByText(messages.requirements.loadError)).toBeHidden();
  });
});
