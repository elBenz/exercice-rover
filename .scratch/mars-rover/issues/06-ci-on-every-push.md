# 06: CI on every push

**What to build:** Every push and pull request runs the project's checks automatically, so a regression is visible before review. The checks also guard the architecture: the core must not import from the server or the viewer.

If time runs short this ticket is the second thing to drop, after the MCP round-trip test in ticket 03.

**Blocked by:** 01

**Status:** ready-for-human

- [x] A GitHub Actions workflow runs on push and on pull request
- [x] It runs type check, lint, tests and build, and fails if any of them fails
- [x] A lint rule fails when the core imports from the server or the viewer
- [ ] The workflow passes on the current branch

## Comments

Workflow in `.github/workflows/ci.yml`; boundary rule is a Biome `noRestrictedImports` override on `src/core/**` (checked with a probe file importing `../server` and `../viewer`). Typecheck, lint, tests and build all pass locally. Last box needs a push to see the GitHub run go green.
