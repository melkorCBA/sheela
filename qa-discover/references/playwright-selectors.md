# Playwright Selector Quick Reference

## Preferred selector priority (most stable → least stable)
1. `data-testid`  →  `page.locator('[data-testid="foo"]')`
2. ARIA role      →  `page.getByRole('button', { name: 'Login' })`
3. Label text     →  `page.getByLabel('Email')`
4. Placeholder    →  `page.getByPlaceholder('Enter email')`
5. Visible text   →  `page.getByText('Submit')`
6. CSS / XPath    →  last resort

## Common actions
```js
await page.goto('https://example.com');
await page.locator('[data-testid="login-btn"]').click();
await page.getByLabel('Email').fill('user@example.com');
await page.getByLabel('Password').fill('secret');
await page.getByRole('button', { name: 'Sign in' }).click();
await page.waitForURL('**/dashboard');
```

## Common assertions
```js
await expect(page.locator('[data-testid="table"]')).toBeVisible();
await expect(page.locator('[data-testid="row"]').first()).toBeVisible();
await expect(page.getByText('Welcome')).toBeVisible();
await expect(page).toHaveURL(/dashboard/);
```

## Saving auth state (after login)
```js
await context.storageState({ path: 'auth.json' });
```

## Waiting for navigation
```js
await page.waitForURL('**/target-path');
await page.waitForLoadState('networkidle');
```
