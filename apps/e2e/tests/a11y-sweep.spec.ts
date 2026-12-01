import { resolve } from 'path';
import { NAV_ITEMS } from '@quality-intelligence/shared/tokens';
import {
  expect,
  expectNoA11yViolations,
  messages,
  openProject,
  signIn,
  test,
  uniqueName,
} from '../support/fixtures';

const SCREENSHOT_DIR = resolve(import.meta.dirname, '..', '..', '..', 'docs', 'screenshots');

test.describe('accessibility sweep', () => {
  for (const mode of ['light', 'dark'] as const) {
    test(`every page passes axe in its empty state in ${mode} mode`, async ({ page, seeder }) => {
      test.slow();
      const project = await seeder.createProject(uniqueName(`Sweep ${mode}`));
      await signIn(page);
      await openProject(page, project);
      if (mode === 'dark')
        await page.getByRole('button', { name: messages.layout.darkMode }).click();

      for (const item of NAV_ITEMS) {
        await page.goto(item.route);
        await expect(page.getByRole('heading', { level: 1, name: item.label })).toBeVisible();
        await page.waitForLoadState('networkidle');
        await test.step(`${item.label} (${mode})`, () => expectNoA11yViolations(page));
        await page.screenshot({ path: resolve(SCREENSHOT_DIR, `empty-${mode}-${item.key}.png`) });
      }
    });
  }

  test('the main journey works with the keyboard alone', async ({ page, seeder }) => {
    const project = await seeder.createProject(uniqueName('Keyboard'));
    const requirement = await seeder.createRequirement(project, uniqueName('Keyboard story'));
    await signIn(page);
    await openProject(page, project);

    const requirementsLink = page
      .getByRole('navigation', { name: messages.layout.navigationLabel })
      .getByRole('link', { name: NAV_ITEMS[1].label, exact: true });
    await requirementsLink.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1, name: NAV_ITEMS[1].label })).toBeVisible();

    const card = page.getByRole('button', { name: new RegExp(requirement.title) });
    await card.focus();
    await expect(card).toBeFocused();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: messages.requirements.edit });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel(messages.requirements.titleLabel)).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(card).toBeFocused();
  });
});
