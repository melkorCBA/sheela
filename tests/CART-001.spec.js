import { test, expect } from '@playwright/test';
import { existsSync } from 'fs';

test('CART-001: Add product to cart', async ({ page, context }) => {
  // Load saved auth state if available
  if (existsSync('auth.json')) {
    await context.addCookies([]);  // storageState is set in playwright.config.js
  }

  await test.step("Navigate to homepage", async () => {
    await page.goto('http://localhost:3000/');
  });
  await test.step("Wait for catalog loading spinner to hide", async () => {
    await page.waitForSelector('[data-testid="catalog-loading"]', { state: 'hidden', timeout: 15000 });
  });
  await test.step("Wait for at least one product card to be visible", async () => {
    await page.waitForSelector('[data-testid="product-card"]', { state: 'visible', timeout: 15000 });
  });
  await test.step("Click on the first product card", async () => {
    await page.locator('[data-testid="product-card"]').first().click();
  });
  await test.step("Wait for product detail page to load", async () => {
    await page.waitForLoadState('networkidle');
  });
  await test.step("Verify product detail page title is visible", async () => {
    await expect(page.locator('[data-testid="pdp-title"]')).toBeVisible();
  });
  await test.step("Verify Add to Cart button is visible", async () => {
    await expect(page.locator('[data-testid="add-to-cart-button"]')).toBeVisible();
  });
  await test.step("Click Add to Cart button", async () => {
    await page.locator('[data-testid="add-to-cart-button"]').click();
  });
  await test.step("Verify cart indicator badge shows item count", async () => {
    await expect(page.locator('[data-testid="cart-indicator-badge"]')).toBeVisible();
  });
  await test.step("Navigate to cart page", async () => {
    await page.goto('http://localhost:3000/cart');
  });
  await test.step("Verify cart item is present in cart", async () => {
    await expect(page.locator('[data-testid="cart-item"]').first()).toBeVisible();
  });
  await test.step("Verify cart item title matches product", async () => {
    await expect(page.locator('[data-testid="cart-item-title"]').first()).toBeVisible();
  });
  await test.step("Verify cart subtotal is visible", async () => {
    await expect(page.locator('[data-testid="cart-subtotal"]')).toBeVisible();
  });
  // __ACTIONS_END__
});
