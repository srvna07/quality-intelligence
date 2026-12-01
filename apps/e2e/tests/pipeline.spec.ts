import { NAV_LABELS } from '@quality-intelligence/shared/tokens';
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

const APPROVE_DRAFTS = /^Approve \d+ drafts$/;
const AI_TIMEOUT_MS = 30_000;

test.describe('requirement to script pipeline', () => {
  test('turns a requirement into reviewed scenarios, test cases and a script', async ({
    page,
    seeder,
  }) => {
    test.slow();
    const project = await seeder.createProject(uniqueName('Pipeline'));
    const requirement = await seeder.createRequirement(project, uniqueName('Add a todo'));
    await signIn(page);
    await openProject(page, project);
    await expect(
      page.getByRole('navigation', { name: messages.dashboard.pipelineLabel }),
    ).toBeVisible();
    await expectNoA11yViolations(page);

    await navigateTo(page, 'requirements');
    await expect(page.getByText(requirement.title)).toBeVisible();
    await expectNoA11yViolations(page);

    await navigateTo(page, 'testScenarios');
    await page.getByLabel(messages.testDesign.requirementLabel).click();
    await page.getByRole('option', { name: requirement.title }).click();
    await page.getByRole('button', { name: messages.testDesign.generate }).click();
    await page.getByRole('button', { name: APPROVE_DRAFTS }).click({ timeout: AI_TIMEOUT_MS });
    await expect(page.getByRole('button', { name: APPROVE_DRAFTS })).toBeHidden();
    await expectNoA11yViolations(page);

    await page.getByRole('button', { name: messages.testDesign.generateCases }).first().click();
    await expect(page.getByRole('heading', { name: NAV_LABELS.testCases })).toBeVisible({
      timeout: AI_TIMEOUT_MS,
    });
    await expect(page.getByLabel(messages.testDesign.requirementLabel)).toHaveValue(
      requirement.title,
    );

    await page.getByRole('button', { name: messages.review.approve }).first().click();
    await expect(page.getByRole('button', { name: messages.review.reopen }).first()).toBeVisible();
    await expectNoA11yViolations(page);

    await page.getByRole('button', { name: messages.testDesign.generateScript }).first().click();
    await expect(page.getByRole('button', { name: messages.scripts.run })).toBeVisible({
      timeout: AI_TIMEOUT_MS,
    });
    await expect(page.getByRole('tab', { name: messages.scripts.codeTab })).toBeVisible();
    await expectNoA11yViolations(page);
  });
});
