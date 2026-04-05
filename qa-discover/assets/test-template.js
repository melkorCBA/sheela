import { test, expect } from '@playwright/test';
import { existsSync } from 'fs';

test('__TEST_ID__: __TEST_NAME__', async ({ page, context }) => {
  // Load saved auth state if available
  if (existsSync('auth.json')) {
    await context.addCookies([]);  // storageState is set in playwright.config.js
  }

  // __ACTIONS_END__
});
