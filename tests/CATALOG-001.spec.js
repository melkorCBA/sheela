import { test, expect } from '@playwright/test';
import { existsSync } from 'fs';

test('CATALOG-001: Product catalog is visible on homepage', async ({ page, context }) => {
  // Load saved auth state if available
  if (existsSync('auth.json')) {
    await context.addCookies([]);  // storageState is set in playwright.config.js
  }

  await test.step("Navigate to homepage", async () => {
    await page.goto('http://localhost:3000/');
  });
  await test.step("Wait for catalog to finish loading", async () => {
    await page.locator('[data-testid="catalog-loading"]').waitFor({ state: 'hidden', timeout: 10000 });
  });
  await test.step("Verify at least one product card is visible", async () => {
    await expect(page.locator('[data-testid="product-card"]').first()).toBeVisible();
  });
  await test.step("Verify product title is visible", async () => {
    await expect(page.locator('[data-testid="product-title"]').first()).toBeVisible();
  });
  await test.step("Verify product price is visible", async () => {
    await expect(page.locator('[data-testid="product-price"]').first()).toBeVisible();
  });
  // __ACTIONS_END__
});
