import { test, expect } from '@playwright/test';
import { existsSync } from 'fs';

test('LOGIN-002: Invalid credentials shows error message', async ({ page, context }) => {
  // Load saved auth state if available
  if (existsSync('auth.json')) {
    await context.addCookies([]);  // storageState is set in playwright.config.js
  }

  await test.step("Navigate to login page", async () => {
    await page.goto('http://localhost:3000/auth/login');
  });
  await test.step("Fill email field with invalid email", async () => {
    await page.locator('[data-testid="auth-login-email"]').fill('wrong@example.com');
  });
  await test.step("Fill password field with wrong password", async () => {
    await page.locator('[data-testid="auth-login-password"]').fill('wrongpassword');
  });
  await test.step("Click Sign In button", async () => {
    await page.locator('[data-testid="auth-login-submit"]').click();
  });
  await test.step("Verify error message is displayed", async () => {
    await expect(page.locator('[data-testid="auth-login-form"]')).toContainText('Invalid login credentials');
  });
  await test.step("Verify still on login page", async () => {
    await expect(page).toHaveURL(/\/auth\/login/);
  });
  // __ACTIONS_END__
});
