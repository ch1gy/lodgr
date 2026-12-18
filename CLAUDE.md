# Lodgr agent rules

## Rules

| Rule | Class (§0a) | Enforced by |
|---|---|---|
| Never read `data/`, `backend/data/`, `uploads/`, `backend/uploads/`, `exports/`, `backend/exports/`, `logs/`, `backend/logs/`, `.env` or `backend/.env`. | K12 | `permissions.deny` in `.claude/settings.json` |
| Never run `cargo run`. From the repo root it loads `.env` and migrates the live database. | K12 | `permissions.deny` in `.claude/settings.json` |
| Pushing asks for approval. | K12 | `permissions.ask` in `.claude/settings.json` |
| Only the Markdown files in `scripts/markdown-allowlist.txt` exist. | K9 | `.claude/hooks/markdown-allowlist.mjs`, `scripts/check-markdown-allowlist.mjs`, the `repo-checks` CI job |
| `cargo audit` runs with no `--ignore`. | K1 | the `cargo audit` step in `.github/workflows/ci.yml` |
| Every bug fix ships a test that fails without the fix. | K10 | review |
| A change to behaviour that `README.md`, `docs/PRIVACY-NOTICE.md` or `docs/INCIDENT-RESPONSE.md` describes also corrects that text. | K9 | review |
| Never edit a file in `backend/migrations/`. Add a new one. | none | review |
| When the real change is bigger than the task, stop and report. | none | review |

## Checks

| Name | Run from | Command |
|---|---|---|
| VB, backend | repo root | `cargo fmt --check && cargo clippy --all-targets --locked -- -D warnings && cargo test -p backend --locked` |
| VF, frontend | `frontend/` | `npm install && npm run lint && npx tsc --noEmit -p tsconfig.json && npm test && npm run build` |
| VE, end to end | `e2e/` | `npm ci && npm test` |
| VR, repo checks | repo root | `node scripts/check-markdown-allowlist.mjs && node --test scripts/*.test.mjs` |
| Run the app on temporary data | a new empty folder outside the repo | "Try it on temporary data" in `README.md` |
