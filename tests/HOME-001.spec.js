import { test as base, expect, chromium } from '@playwright/test';

// Override storageState for this guest test — run in a clean context with no auth
const test = base.extend({
  page: async ({}, use) => {
    const browser = await chromium.launch();
    const ctx = await browser.newContext(); // no storageState = guest session
    const page = await ctx.newPage();
    await use(page);
    await browser.close();
  },
});

test('HOME-001: Homepage loads correctly for guest users', async ({ page }) => {

  await test.step("Navigate to homepage", async () => {
    await page.goto('http://localhost:3000/');
  });
  await test.step("Verify page title is correct", async () => {
    await expect(page).toHaveTitle('V-Nimavum Storefront');
  });
  await test.step("Verify URL stays on homepage (no unexpected redirect)", async () => {
    await expect(page).toHaveURL(/.*localhost:3000\//);
  });
  await test.step("Verify header brand link is visible", async () => {
    await expect(page.getByRole('link', { name: /nimavum/i })).toBeVisible();
  });
  await test.step("Verify navigation links are present (Shop All, About, Contact Us)", async () => {
    await expect(page.getByRole('link', { name: 'Shop All' })).toBeVisible(); await expect(page.getByRole('link', { name: 'About' })).toBeVisible(); await expect(page.getByRole('link', { name: 'Contact Us' })).toBeVisible();
  });
  await test.step("Verify cart indicator is visible in header", async () => {
    await expect(page.locator('[data-testid="cart-indicator"]')).toBeVisible();
  });
  await test.step("Verify catalog content area is present", async () => {
    await expect(page.locator('[data-testid="catalog-loading"]')).toBeVisible();
  });
  await test.step("Verify no authentication error text is present", async () => {
    await expect(page.getByText('Unauthorized')).not.toBeVisible(); await expect(page.getByText('403')).not.toBeVisible(); await expect(page.getByText('401')).not.toBeVisible();
  });
  // __ACTIONS_END__
});
