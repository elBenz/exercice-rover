## Agent skills

### Issue tracker

Issues live as local markdown files under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Code

- Spec: `.scratch/mars-rover/spec.md`. Read the sections your ticket names.
- Core public API: `src/core/index.ts`.
- Drive a running server (`npm start`) without an MCP client: `node scripts/drive.mjs 'create_grid={"maxX":4,"maxY":8}' get_world`.

## Working rules

- Change files with the Edit and Write tools only, never with string replacements run through Bash: those fail silently when nothing matches.
- Before committing, run `npm run verify`. Vitest does not type-check, so green tests are not enough.
- Review always runs as two parallel sub-agents that did not write the code, whatever the diff size.
