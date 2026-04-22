import { test, expect } from '@playwright/test';
import { existsSync } from 'fs';

test('LOGIN-001: Successful admin login', async ({ page, context }) => {
  // Load saved auth state if available
  if (existsSync('auth.json')) {
    await context.addCookies([]);  // storageState is set in playwright.config.js
  }

  await test.step("Navigate to login page", async () => {
    await page.goto('http://localhost:3000/auth/login');
  });
  await test.step("Fill email field with valid admin email", async () => {
    await page.locator('[data-testid="auth-login-email"]').fill('dadcbds@gmail.com');
  });
  await test.step("Fill password field", async () => {
    await page.locator('[data-testid="auth-login-password"]').fill('Abcd@12345');
  });
  await test.step("Click Sign In button", async () => {
    await page.locator('[data-testid="auth-login-submit"]').click();
  });
  await test.step("Verify redirect away from login page", async () => {
    await expect(page).not.toHaveURL(/\/auth\/login/);
  });
  // __ACTIONS_END__
});
