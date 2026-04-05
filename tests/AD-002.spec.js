import { test, expect } from '@playwright/test';
import { existsSync } from 'fs';

test('AD-002: I can see all my boxes', async ({ page, context }) => {
  // Load saved auth state if available
  if (existsSync('auth.json')) {
    await context.addCookies([]);  // storageState is set in playwright.config.js
  }

  await test.step("Navigate to login page", async () => {
    await page.goto('http://localhost:3000/auth/login');
  });
  await test.step("Fill email", async () => {
    await page.locator('[data-testid="auth-login-email"]').fill('dadcbds@gmail.com');
  });
  await test.step("Fill password", async () => {
    await page.locator('[data-testid="auth-login-password"]').fill('Abcd@12345');
  });
  await test.step("Click Sign In", async () => {
    await page.locator('[data-testid="auth-login-submit"]').click();
  });
  await test.step("Save auth session", async () => {
    await context.storageState({ path: 'auth.json' });
  });
  await test.step("Navigate to /admin/inventory", async () => {
    await page.goto('http://localhost:3000/admin/inventory');
  });
  await test.step("Verify inventory table is visible", async () => {
    await expect(page.locator('[data-testid="admin-inventory-table"]')).toBeVisible();
  });
  await test.step("Verify at least one inventory row exists", async () => {
    await expect(page.locator('[data-testid="admin-inventory-row"]').first()).toBeVisible();
  });
  await test.step("Verify product title is visible in first row", async () => {
    await expect(page.locator('[data-testid="admin-product-title"]').first()).toBeVisible();
  });
  await test.step("Verify product SKU is visible in first row", async () => {
    await expect(page.locator('[data-testid="admin-product-sku"]').first()).toBeVisible();
  });
  await test.step("Verify product inventory count is visible in first row", async () => {
    await expect(page.locator('[data-testid="admin-product-inventory"]').first()).toBeVisible();
  });
  // __ACTIONS_END__
});
