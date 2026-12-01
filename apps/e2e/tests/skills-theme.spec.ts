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

const SKILL_NAME = /^Test Healing/;

test.describe('skills and appearance', () => {
  test('a QA lead edits a skill and saves it as a new version', async ({ page, seeder }) => {
    const project = await seeder.createProject(uniqueName('Skills'));
    await signIn(page, 'qa_lead');
    await openProject(page, project);
    await navigateTo(page, 'skills');
    await expectNoA11yViolations(page);

    await page.getByRole('button', { name: SKILL_NAME }).click();
    await page.getByRole('tab', { name: messages.skills.editTab }).click();
    const editor = page.getByRole('textbox', { name: messages.skills.editorLabel });
    await editor.click();
    await page.keyboard.press('Control+End');
    await page.keyboard.type('\nAlways attach the trace when diagnosing.');
    await page.getByLabel(messages.skills.changeNoteLabel).fill('Mention traces');
    await expectNoA11yViolations(page);
    await page.getByRole('button', { name: messages.skills.saveVersion }).click();

    await expect(page.getByText(messages.toasts.saved)).toBeVisible();
    await page.getByRole('tab', { name: messages.skills.historyTab }).click();
    await expect(page.getByText(messages.skills.versionNumber(2))).toBeVisible();
  });

  test('asks before leaving a skill with unsaved edits', async ({ page, seeder }) => {
    const project = await seeder.createProject(uniqueName('Unsaved'));
    await signIn(page, 'qa_lead');
    await openProject(page, project);
    await navigateTo(page, 'skills');
    await page.getByRole('button', { name: SKILL_NAME }).click();
    await page.getByRole('tab', { name: messages.skills.editTab }).click();
    await page.getByRole('textbox', { name: messages.skills.editorLabel }).click();
    await page.keyboard.type('Draft line ');

    await navigateTo(page, 'dashboard');
    const prompt = page.getByRole('dialog', { name: messages.common.unsavedTitle });
    await expect(prompt).toBeVisible();
    await expectNoA11yViolations(page);
    await prompt.getByRole('button', { name: messages.common.stay }).click();
    await expect(page.getByRole('textbox', { name: messages.skills.editorLabel })).toContainText(
      'Draft line',
    );

    await navigateTo(page, 'dashboard');
    await page
      .getByRole('dialog', { name: messages.common.unsavedTitle })
      .getByRole('button', { name: messages.common.leave })
      .click();
    await expect(
      page.getByRole('navigation', { name: messages.dashboard.pipelineLabel }),
    ).toBeVisible();
  });

  test('a tester can read skills but not edit them', async ({ page, seeder }) => {
    const project = await seeder.createProject(uniqueName('Tester skills'));
    await signIn(page, 'tester');
    await openProject(page, project);
    await navigateTo(page, 'skills');
    await page.getByRole('button', { name: SKILL_NAME }).click();

    await expect(page.getByRole('tab', { name: messages.skills.viewTab })).toBeVisible();
    await expect(page.getByRole('tab', { name: messages.skills.editTab })).toBeHidden();
  });

  test('dark mode persists across reloads and stays accessible', async ({ page, seeder }) => {
    const project = await seeder.createProject(uniqueName('Dark'));
    await signIn(page);
    await openProject(page, project);
    await page.getByRole('button', { name: messages.layout.darkMode }).click();
    await page.reload();

    await expect(page.getByRole('button', { name: messages.layout.lightMode })).toBeVisible();
    await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
    await expectNoA11yViolations(page);
  });
});
