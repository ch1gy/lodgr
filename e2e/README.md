# End-to-end tests

Playwright drives the built frontend in Chromium against the real backend.

```bash
cd e2e
npm ci
npx playwright install chromium     # once
npm test
```

`support/global-setup.ts` does everything else: it builds the frontend and the
backend, starts the backend binary from a temp working directory with throwaway
secrets, a temp `DATA_DIR`, no SMTP settings and a port the OS picked, and seeds
a client with two tickets through the API. When the run ends the server is
stopped and the temp folder is deleted. It never touches a real database.

Set `E2E_SKIP_BUILD=1` to reuse an existing `frontend/dist` and `target/debug`
build while iterating.

Output goes to `results/` (git-ignored): a numbered full-page screenshot per
step in `results/screenshots/`, the invoice and report PDFs the run produced,
the HTML report in `results/report/`, traces for failures in
`results/artifacts/`, and the server log in `results/server.log`. CI uploads the
whole folder as the `e2e-results` artifact.

The tests run in order against one signed-in session (a client is added, then a
ticket is filed for it, and so on). They reach ticket pages by clicking, because
a direct load of `/tickets/:id` hits the API route until the move under `/api`
(audit item F1).

The PDF steps use the real worker in `backend/` (`npm ci` there, once; the setup
does it if `backend/node_modules` is missing). In containers or CI images where
Chromium's sandbox cannot start, set `PDF_NO_SANDBOX=1`.

`@playwright/test` is pinned to an exact version, and each version needs the
Chromium revision it was released with.
