import { RUN_STATUS_LABELS, testScriptDetailRoute } from '@quality-intelligence/shared/tokens';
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

const RUN_TIMEOUT_MS = 120_000;
const AI_TIMEOUT_MS = 30_000;
const FINISHED = new RegExp(
  `^(${[RUN_STATUS_LABELS.passed, RUN_STATUS_LABELS.failed, RUN_STATUS_LABELS.error].join('|')})$`,
);

test.describe('test runner', () => {
  test('runs a script, heals the failure and lists the run in the history', async ({
    page,
    seeder,
  }) => {
    test.setTimeout(RUN_TIMEOUT_MS * 2);
    const project = await seeder.createProject(uniqueName('Runner'));
    const requirement = await seeder.createRequirement(project, uniqueName('Add a todo'));
    const script = await seeder.createScript(project, requirement);
    await signIn(page);
    await openProject(page, project);

    await page.goto(testScriptDetailRoute(script.id));
    await page.getByRole('button', { name: messages.scripts.run }).click();

    await expect(page.getByText(messages.toasts.runStarted)).toBeVisible();
    await expect(page.getByLabel(messages.runs.logsLabel)).toBeVisible();
    await expect(page.getByText(FINISHED).first()).toBeVisible({ timeout: RUN_TIMEOUT_MS });
    await expect(page.getByText(RUN_STATUS_LABELS.failed).first()).toBeVisible();
    await expectNoA11yViolations(page);

    await page.getByRole('button', { name: messages.runs.heal }).click();
    await expect(page.getByText(messages.toasts.fixProposed)).toBeVisible({
      timeout: AI_TIMEOUT_MS,
    });
    await expect(page.getByRole('tab', { name: messages.scripts.healingTab(1) })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(page.getByText(messages.scripts.rootCause)).toBeVisible();
    await expectNoA11yViolations(page);
    await page.getByRole('button', { name: messages.scripts.applyFix }).click();
    await expect(page.getByText(messages.toasts.fixApplied)).toBeVisible();
    await expect(page.getByText(messages.scripts.version(2))).toBeVisible();

    await navigateTo(page, 'testRunner');
    await expect(page.getByText(script.fileName).first()).toBeVisible();
    const duration = page.getByRole('columnheader', { name: messages.runs.columns.duration });
    await duration.getByRole('button').click();
    await expect(duration).toHaveAttribute('aria-sort', 'descending');
    await duration.getByRole('button').click();
    await expect(duration).toHaveAttribute('aria-sort', 'ascending');
    await expect(page).toHaveURL(/sort=durationMs&order=asc/);
    await expectNoA11yViolations(page);
  });
});
