import { TEST_USERS } from '../../api/test/helpers/test-users';
import { LOGIN_ROUTE } from '@quality-intelligence/shared/tokens';
import { expect, expectNoA11yViolations, messages, signIn, test } from '../support/fixtures';

test.describe('authentication', () => {
  test('rejects a wrong password and stays on the login page', async ({ page }) => {
    await page.goto(LOGIN_ROUTE);
    await page.getByLabel(messages.login.emailLabel).fill(TEST_USERS.admin);
    await page.getByLabel(messages.login.passwordLabel, { exact: true }).fill('wrong-password-1');
    await page.getByRole('button', { name: messages.login.submit }).click();

    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`${LOGIN_ROUTE}$`));
  });

  test('login page has no serious accessibility issues', async ({ page }) => {
    await page.goto(LOGIN_ROUTE);
    await expect(page.getByRole('button', { name: messages.login.submit })).toBeVisible();

    await expectNoA11yViolations(page);
  });

  test('signs in, keeps the session on refresh and signs out', async ({ page }) => {
    await signIn(page);
    await page.reload();
    await expect(page.getByRole('heading', { name: messages.projects.title })).toBeVisible();

    await page.getByRole('button', { name: messages.layout.signOut }).click();

    await expect(page).toHaveURL(new RegExp(`${LOGIN_ROUTE}$`));
  });

  test('redirects anonymous visitors to the login page', async ({ page }) => {
    await page.goto('/dashboard');

    await expect(page).toHaveURL(new RegExp(`${LOGIN_ROUTE}$`));
  });
});
