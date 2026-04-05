---
name: qa-discover
description: Use this skill when the user wants to discover, explore, or map out how to test a web app from a test plan. Triggers when the user provides a QA test plan in markdown and wants to generate a Playwright test script by exploring the site. Also triggers when the user says "discover the test path", "figure out how to run this test", or "explore the site for testing". Use this before qa-execute — it produces the spec file that qa-execute runs.
---

# qa-discover — Test Path Discovery Skill

## Purpose
Given a markdown test plan, autonomously explore a website using Playwright DOM inspection,
map each test step to a concrete Playwright action, and produce a ready-to-run spec file.

---

## When to use
The user provides a test plan in markdown (like `AD-002: I can see all my boxes`).
Use this skill to produce `tests/<TEST_ID>.spec.js` before any test can be executed.

---

## Scripts available (run from repo root)

| Script | Purpose |
|---|---|
| `node qa-discover/scripts/init.js --test-id <ID> --name "<name>"` | Create the empty spec file |
| `node qa-discover/scripts/explore.js --url <URL> [--auth auth.json] [--save-auth]` | Dump DOM of a page as JSON |
| `node qa-discover/scripts/record.js --test-id <ID> --step "<desc>" --action "<code>"` | Append one action to the spec |

---

## Discovery loop — follow these steps exactly

### 0. Parse the test plan
Read the user's markdown test plan. Extract:
- `TEST_ID` (e.g. `AD-002`)
- `TEST_NAME` (e.g. `I can see all my boxes`)
- Each numbered step

### 1. Initialise the spec file
```
node qa-discover/scripts/init.js --test-id AD-002 --name "I can see all my boxes"
```

### 2. Determine the starting URL
Look at step 1 of the test plan for a path (e.g. `/admin/inventory`).
If the site requires login first, start at the root URL or the login page.

### 3. Explore → decide → record (repeat for every step)

**a. Explore** the current page:
```
node qa-discover/scripts/explore.js --url <full-url>
```
The script outputs a JSON snapshot with: `url`, `title`, `testIds`, `buttons`, `links`, `fields`, `headings`.

**b. Match** the current test plan step against the snapshot:
- If the step says "navigate to /foo" → action is `await page.goto('/foo');`
- If the step says "click button X" → find matching `buttons[]` or `testIds[]` entry → use `data-testid` if available, else ARIA role
- If the step says "verify element visible" → use `expect(locator).toBeVisible()`
- If the step says "fill form field" → use `page.getByLabel()` or `page.locator('[data-testid]').fill()`

**c. Record** the action:
```
node qa-discover/scripts/record.js \
  --test-id AD-002 \
  --step "Navigate to /admin/inventory" \
  --action "await page.goto('/admin/inventory');"
```

**d. For assertions**, record them in the same or a follow-up step:
```
node qa-discover/scripts/record.js \
  --test-id AD-002 \
  --step "Verify inventory table is visible" \
  --action "await expect(page.locator('[data-testid=\"admin-inventory-table\"]')).toBeVisible();"
```

### 4. Handle login (if the site redirects away from the target URL)
Detect: the `explore.js` output `url` field will differ from what you requested.
Action:
1. Explore the login page
2. Record `page.getByLabel('Email').fill(...)` etc.
3. Record the login button click
4. Record `await context.storageState({ path: 'auth.json' });` to persist the session
5. Continue from step 2 of the test plan

### 5. Finish
After all steps are recorded, print the final spec file path:
`tests/<TEST_ID>.spec.js is ready. Run it with the qa-execute skill.`

---

## Selector priority (from `references/playwright-selectors.md`)
1. `data-testid` — always prefer this if present
2. ARIA role + name
3. Label text
4. Placeholder text
5. Visible text

---

## Notes
- Always run scripts from the **repo root** (not from inside `qa-discover/`)
- The `auth.json` file is automatically reused by `explore.js` on subsequent calls if it exists
- Do NOT skip steps — every step in the test plan must produce at least one recorded action
