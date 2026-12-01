import { AI_MESSAGES } from '@quality-intelligence/shared/tokens';
import { AI_FAILURE_MARKER } from '../../api/test/helpers/ai-markers';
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

test.describe('AI failures', () => {
  test('shows a retryable error, saves nothing and keeps the page usable', async ({
    page,
    seeder,
  }) => {
    const project = await seeder.createProject(uniqueName('AI failure'));
    const requirement = await seeder.createRequirement(
      project,
      `${uniqueName('Flaky AI')} ${AI_FAILURE_MARKER}`,
    );
    await signIn(page);
    await openProject(page, project);
    await navigateTo(page, 'testScenarios');
    await page.getByLabel(messages.testDesign.requirementLabel).click();
    await page.getByRole('option', { name: requirement.title }).click();

    const generate = page.getByRole('button', { name: messages.testDesign.generate });
    await generate.click();

    await expect(page.getByText(AI_MESSAGES.failed)).toBeVisible();
    await expect(page.getByText(messages.testDesign.noScenarios)).toBeVisible();
    await expect(generate).toBeEnabled();
    await expectNoA11yViolations(page);

    await page.reload();
    await expect(page.getByLabel(messages.testDesign.requirementLabel)).toHaveValue(
      requirement.title,
    );
    await expect(page.getByText(messages.testDesign.noScenarios)).toBeVisible();
  });
});
