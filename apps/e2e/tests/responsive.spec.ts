import { resolve } from 'path';
import type { Page } from '@playwright/test';
import {
  REQUIREMENTS_ROUTE,
  SELECT_PROJECT_ROUTE,
  SKILLS_ROUTE,
  TEST_SCENARIOS_ROUTE,
  DASHBOARD_ROUTE,
} from '@quality-intelligence/shared/tokens';
import { expect, openProject, signIn, test, uniqueName } from '../support/fixtures';

const SCREENSHOT_DIR = resolve(import.meta.dirname, '..', '..', '..', 'docs', 'screenshots');
const WIDTHS = [1440, 1024, 768];
const HEIGHT = 900;
const PAGES = [
  { name: 'projects', route: SELECT_PROJECT_ROUTE },
  { name: 'dashboard', route: DASHBOARD_ROUTE },
  { name: 'requirements', route: REQUIREMENTS_ROUTE },
  { name: 'test-scenarios', route: TEST_SCENARIOS_ROUTE },
  { name: 'skills', route: SKILLS_ROUTE },
];

const horizontalOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

test.describe('responsive layout', () => {
  for (const width of WIDTHS) {
    test(`every main page fits ${width}px without horizontal scrolling`, async ({
      page,
      seeder,
    }) => {
      const project = await seeder.createProject(uniqueName(`Layout ${width}`));
      await seeder.createRequirement(
        project,
        'A deliberately long requirement title that checks how cards wrap when the text keeps going past the width of a single line',
      );
      await page.setViewportSize({ width, height: HEIGHT });
      await signIn(page);
      await openProject(page, project);

      for (const target of PAGES) {
        await page.goto(target.route);
        await page.waitForLoadState('networkidle');
        expect(await horizontalOverflow(page), `${target.name} at ${width}px`).toBeLessThanOrEqual(
          0,
        );
        await page.screenshot({ path: resolve(SCREENSHOT_DIR, `${target.name}-${width}.png`) });
      }
    });
  }
});
