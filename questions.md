# Clarifying Questions

## Tech Stack
1. Should this be Node.js/TypeScript or Python? (Playwright supports both)
    As I know skills is just a directory with these folder structure:
    my-skill/
├── SKILL.md          # Required: instructions + metadata
├── scripts/          # Optional: executable code
├── references/       # Optional: documentation
└── assets/           # Optional: templates, resources
so while there will be script/ commands. Do we still need to pick a stack? and if it why ?
2. How should the "skills" be exposed — as **MCP tools** (so any Claude-based agent can use them), as a **standalone CLI**, or something else?
No. It should be packaged as a folder. later i have a plan to publish to a skills marketplace like skillsMP.

## Phase 1 — Path Discovery
3. When the agent "explores" the page, should it work via **screenshots** (visual analysis) or **DOM inspection** (reading element structure/HTML)? Or both? Let;s go with DOM for now.
4. The exploration loop: should it be fully autonomous (AI decides next step, calls tool, repeats until done), or **semi-interactive** (pauses and asks the user to confirm each step)? Should be fully autonomous
5. Where does the **test plan** come from — a markdown file on disk, pasted directly as input, or something else?
it will be given by user in mark down format.

## Phase 2 — Test Execution
6. When executing the saved Playwright script, should it run **headless** (no visible browser) or **headed** (browser visible)?
by default it should be headless. but there should be option to run it in browser mode based on user requirement.
7. Should the results be reported as a pass/fail summary, a detailed log, or a structured file (JSON/HTML report)?
Structured fie. it should also say which phase it go fail (meaning it failed during a exploration run where agent trying to figure out how to execute the test or it failed during dumb test execution phase, where agent execute the test script. Also the report should clearly indicated on why it failed). these results should be written to a file

## Target Site
8. Do you have a **specific site** to test against during development, or should we build this generically? (The spec mentions `/admin/inventory` as an example — is that a real site you have access to?)
generically. Should work on nay site

## General
9. Should login/auth state be **persisted between runs** (e.g., saved cookies/session), or re-authenticated each time?
Yes.

