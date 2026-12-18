# Lodgr agent rules

## Rules

| Rule | Class (§0a) | Enforced by |
|---|---|---|
| The Read, Edit and Write tools never open `data/`, `backend/data/`, `uploads/`, `backend/uploads/`, `exports/`, `backend/exports/`, `logs/`, `backend/logs/`, `.env`, `backend/.env`, `frontend/.env*`, `_lodgr-db-backup*/` or any `*.db`, `*.db-wal` or `*.db-shm` file. | K12 | `permissions.deny` in `.claude/settings.json` for those three tools. A shell command such as `cat` or `sqlite3` is not covered: `review` |
| Never run `cargo run` from the repo root: it loads `.env` and migrates the live database. | K12 | `permissions.deny` stops the exact command `cargo run`. `cargo r`, a different spelling, or starting the built binary is not covered: `review` |
| Pushing asks for approval. | K12 | `permissions.ask` in `.claude/settings.json` |
| Only the Markdown files in `scripts/markdown-allowlist.txt` exist. Agents do not edit that file. | K9 | `.claude/hooks/markdown-allowlist.mjs`, `scripts/check-markdown-allowlist.mjs`, the `repo-checks` CI job |
| `cargo audit` runs with no `--ignore`. | K1 | the `cargo audit` step in `.github/workflows/ci.yml` |
| No `allow(...)` or `expect(...)` attribute, outer or inner, with or without a reason, in any `.rs` file under `backend/src`. | K1 | `backend/tests/crate_root_lints.rs`: `no_allow_or_expect_attribute_exists_under_backend_src` fails and names file and line. It also checks that `lib.rs` and `main.rs` each carry the same ten-lint `#![deny(...)]` list (`lib_and_main_deny_exactly_the_expected_lints`). clippy `allow_attributes` is in that list but does not see `expect` or inner `allow`. `backend/tests` is not covered |
| No `unwrap`, `expect` or `panic!` in the backend library and binary crates outside test code. | K4 | clippy `unwrap_used`, `expect_used`, `panic` in the same `#![deny(...)]` lists; `clippy.toml` allows them in `#[cfg(test)]` code |
| No integer `as` cast that truncates, drops a sign or wraps in the backend library and binary crates. | K2 | clippy `cast_possible_truncation`, `cast_sign_loss`, `cast_possible_wrap` in the same lists |
| No string slicing by byte range. Use `text::char_len` for a limit people see and `text::byte_len` where bytes are meant, never `str::len` or `String::len`. | K3 | clippy `string_slice` and `disallowed_methods` (paths in `clippy.toml`) in the same lists; `backend/Cargo.toml` sets `disallowed_methods = "allow"` so the test crates are not checked |
| Every bug fix ships a test that fails without the fix. | K10 | review |
| A change to behaviour that `README.md`, `docs/PRIVACY-NOTICE.md` or `docs/INCIDENT-RESPONSE.md` describes also corrects that text. | K9 | review |
| Never edit a file in `backend/migrations/`. Add a new one. | none | review |
| When the real change is bigger than the task, stop and report. | none | review |

## Checks

| Name | Run from | Command |
|---|---|---|
| VB, backend | repo root | `cargo fmt --check && cargo clippy --all-targets --locked -- -D warnings && cargo test -p backend --locked` |
| VF, frontend | `frontend/` | `npm ci && npm run lint && npx tsc --noEmit -p tsconfig.json && npm test && npm run build` |
| VE, end to end | `e2e/` | `npm ci && npm test` |
| VR, repo checks | repo root | `node scripts/check-markdown-allowlist.mjs && node --test scripts/*.test.mjs` |
| Run the app on temporary data | a new empty folder outside the repo | "Try it on temporary data" in `README.md` |
