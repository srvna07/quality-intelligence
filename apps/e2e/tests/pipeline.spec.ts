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
const REVIEWED_SUFFIX = ' (reviewed)';

const JOURNEYS = [
  { kind: 'simple form', title: 'Sign in with valid credentials' },
  { kind: 'negative case', title: 'Sign-in rejects an invalid password' },
  { kind: 'multi-step flow', title: 'Manage a todo list from add to clear completed' },
];

test.describe('requirement to script pipeline', () => {
  for (const journey of JOURNEYS) {
    test(`turns a ${journey.kind} requirement into reviewed scenarios, test cases and a script`, async ({
      page,
      seeder,
    }) => {
      test.slow();
      const project = await seeder.createProject(uniqueName('Pipeline'));
      const requirement = await seeder.createRequirement(project, uniqueName(journey.title));
      await signIn(page);
      await openProject(page, project);
      await expect(
        page.getByRole('navigation', { name: messages.dashboard.pipelineLabel }),
      ).toBeVisible();
      await expectNoA11yViolations(page);

      await navigateTo(page, 'requirements');
      await expect(page.getByText(requirement.title)).toBeVisible();

      await navigateTo(page, 'testScenarios');
      await page.getByLabel(messages.testDesign.requirementLabel).click();
      await page.getByRole('option', { name: requirement.title }).click();
      await page.getByRole('button', { name: messages.testDesign.generate }).click();
      await expect(
        page.getByRole('status').filter({ hasText: messages.loader.scenarios }),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: APPROVE_DRAFTS })).toBeVisible({
        timeout: AI_TIMEOUT_MS,
      });
      await expectNoA11yViolations(page);

      await page.getByRole('button', { name: messages.common.edit, exact: true }).first().click();
      const scenarioDialog = page.getByRole('dialog', { name: messages.testDesign.editScenario });
      const scenarioTitle = scenarioDialog.getByLabel(messages.testDesign.titleLabel);
      const editedScenario = `${await scenarioTitle.inputValue()}${REVIEWED_SUFFIX}`;
      await scenarioTitle.fill(editedScenario);
      await scenarioDialog.getByRole('button', { name: messages.common.save }).click();
      await expect(page.getByText(editedScenario)).toBeVisible();

      await page.getByRole('button', { name: APPROVE_DRAFTS }).click();
      await expect(page.getByRole('button', { name: APPROVE_DRAFTS })).toBeHidden();
      await page.getByRole('button', { name: messages.testDesign.generateCases }).first().click();
      await expect(
        page.getByRole('status').filter({ hasText: messages.loader.testCases }),
      ).toBeVisible();
      await expect(page.getByRole('heading', { name: NAV_LABELS.testCases })).toBeVisible({
        timeout: AI_TIMEOUT_MS,
      });
      await expect(page.getByLabel(messages.testDesign.requirementLabel)).toHaveValue(
        requirement.title,
      );

      await page.getByRole('button', { name: messages.common.edit, exact: true }).first().click();
      const caseDialog = page.getByRole('dialog', { name: messages.testDesign.editCase });
      const caseTitle = caseDialog.getByLabel(messages.testDesign.titleLabel);
      const editedCase = `${await caseTitle.inputValue()}${REVIEWED_SUFFIX}`;
      await caseTitle.fill(editedCase);
      await caseDialog.getByRole('button', { name: messages.common.save }).click();
      await expect(page.getByText(editedCase)).toBeVisible();
      await page.getByRole('button', { name: messages.review.approve }).first().click();
      await expect(
        page.getByRole('button', { name: messages.review.reopen }).first(),
      ).toBeVisible();
      await expectNoA11yViolations(page);

      await page.getByRole('button', { name: messages.testDesign.generateScript }).first().click();
      await expect(
        page.getByRole('status').filter({ hasText: messages.loader.script }),
      ).toBeVisible();
      await expect(page.getByRole('button', { name: messages.scripts.run })).toBeVisible({
        timeout: AI_TIMEOUT_MS,
      });
      await expect(page.getByRole('heading', { name: editedCase })).toBeVisible();
      await expect(page.getByRole('tab', { name: messages.scripts.codeTab })).toBeVisible();
      await expectNoA11yViolations(page);
    });
  }
});
