import { defineConfig } from '@playwright/test';
import { existsSync } from 'fs';

export default defineConfig({
  testDir: './tests',
  reporter: [
    ['json', { outputFile: 'results/playwright-raw.json' }],
    ['list'],
  ],
  use: {
    headless: true,
    storageState: existsSync('auth.json') ? 'auth.json' : undefined,
  },
});
