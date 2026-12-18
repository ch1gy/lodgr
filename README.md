# Lodgr

Lodgr is a self-hosted support desk and invoicing app. One desk account manages a set of clients. Each client signs in to see their own tickets and invoices.

The backend is a Rust API (Axum, SQLite). The frontend is a React and TypeScript app built with Vite.

## What it does

- Tickets with status changes, messages, file attachments, desk-only internal notes, and recurring tickets.
- Clients, with sub-clients, archiving, restore, export, and permanent delete.
- Invoices with a desk profile, per-invoice VAT rate, recurring invoices, and PDF output.
- PDF reports per client for a date range.
- Sign-in with email and password, or with a magic link.
- Optional email notifications over SMTP. Email is off when `SMTP_HOST` is not set.

## Stack

| Part | Technology |
|---|---|
| HTTP server | axum 0.7, tokio |
| Database | SQLite through sqlx 0.9, in WAL mode |
| Passwords and key derivation | Argon2id |
| Field encryption | AES-256-GCM |
| Access tokens | JWT, HS256 |
| Email | lettre |
| PDF output | Node and puppeteer (`backend/package.json`), headless Chromium |
| Frontend | React 18, React Router 6, TanStack Query 5, Axios, Vite 6 |

## Project layout

```
backend/
  migrations/      SQL migrations, run at startup
  assets/fonts/    fonts embedded in invoice and report PDFs
  pdf-worker.js    prints HTML to PDF with headless Chromium
  src/
    routes/        HTTP handlers
    services/      business logic
    db/            SQL
frontend/
  src/             api, auth, components, hooks, pages, styles, theme, utils
e2e/               Playwright tests
docs/              privacy notice and incident response plan
scripts/           repository checks
```

## Setup

### 1. Configure

```bash
cp .env.example .env
openssl rand -hex 32
```

Run `openssl rand -hex 32` once for each of `JWT_SECRET`, `ENCRYPTION_SALT`, and `EMAIL_HASH_SALT`, and paste the results into `.env`. Set `ENCRYPTION_PASSPHRASE` and `DESK_INITIAL_PASSWORD` to your own values. With the default `COOKIE_SECURE=true`, set `BASE_URL` to an `https://` address, or the server stops at startup.

Never change `ENCRYPTION_PASSPHRASE`, `ENCRYPTION_SALT`, or `EMAIL_HASH_SALT` after the first run. Back them up apart from the database.

### 2. Run the backend

```bash
cargo run -p backend
```

The server loads `.env` from the current folder or the nearest parent folder that has one. At startup it logs the data directory, the database file, and the frontend directory.

- With `DATA_DIR` set, the database is `DATA_DIR/support.db`, and `uploads/`, `exports/`, and `logs/` are inside `DATA_DIR`.
- With `DATA_DIR` unset, the database is `data/support.db` and `uploads/`, `exports/`, and `logs/` are in the folder you start the server from. The server logs a warning. It also logs a warning when the database file does not exist yet and it is about to create an empty one.
- A relative `DATA_DIR` resolves against the folder you start the server from.
- To move an existing install to `DATA_DIR`, stop the server. Move `data/support.db`, `data/support.db-wal`, and `data/support.db-shm` to `DATA_DIR/`. Move `uploads/`, `exports/`, and `logs/` into `DATA_DIR/`. Then set `DATA_DIR` in `.env`.
- The server serves the built frontend from `STATIC_DIR`. If you leave `STATIC_DIR` unset, it looks for `frontend/dist` in the current folder, then one folder up, then next to the checkout the binary was built from. With `COOKIE_SECURE=true`, a missing `index.html` stops the server. With `COOKIE_SECURE=false`, the server only logs a warning.

On the first start the server:

1. Creates `logs/`.
2. Derives the encryption key with Argon2id.
3. Creates the folder of the database file, `uploads/`, and `exports/`.
4. Creates the database file and runs the migrations.
5. Creates the desk account with the email in `DESK_EMAIL` and the password in `DESK_INITIAL_PASSWORD`. Without `DESK_INITIAL_PASSWORD`, the password is `changeme`, and the server logs a warning.
6. Starts the background jobs.

On every start, the server creates the desk account if no user has the email in `DESK_EMAIL`. `DESK_INITIAL_PASSWORD` is read only then. If you change `DESK_EMAIL` later, the next start creates another desk account.

To change the desk password, sign in as the desk, open Settings, and use Password. The page calls `PATCH /auth/password`. Change it after the first sign-in.

`GET /health` needs no sign-in. It answers `200` with `{"status":"ok","db":"ok","uptime_secs":N}` when the database answers a ping, and `503` with `{"status":"degraded","db":"error","uptime_secs":N}` when it does not. The ping result is cached for 10 seconds.

### 3. Run the frontend in development

```bash
cd frontend
npm install
npm run dev
```

The app opens at `http://localhost:5173`. The Vite dev server forwards `/auth`, `/tickets`, `/admin`, `/reports`, and `/uploads` to `http://localhost:3000`. For production, run `npm run build` and point `STATIC_DIR` at `frontend/dist`.

### 4. Set up PDF output

Invoice PDFs, report PDFs, and the PDF preview need Node 18 or later and a Chromium that puppeteer downloads. Install them once:

```bash
cd backend
npm ci
```

The download is a few hundred MB. Without this step, everything except PDF output works. The worker prints the page with JavaScript off and blocks every request except `data:` and `about:` URLs. The server runs at most two renders at once.

## Try it on temporary data

Use this to run the app without touching a real database. The server loads `.env` from the current folder or any parent folder, so start it from a new folder outside the checkout, and set every variable in the shell.

```bash
cargo build -p backend
(cd frontend && npm install && npm run build)

WORK=$(mktemp -d)
cd "$WORK"
DESK_PASSWORD=$(openssl rand -hex 12)
echo "Desk password: $DESK_PASSWORD"
DATA_DIR="$WORK/data" \
STATIC_DIR="<checkout>/frontend/dist" \
BIND_ADDR=127.0.0.1:3100 \
BASE_URL=http://127.0.0.1:3100 \
COOKIE_SECURE=false \
JWT_SECRET=$(openssl rand -hex 32) \
EMAIL_HASH_SALT=$(openssl rand -hex 32) \
ENCRYPTION_SALT=$(openssl rand -hex 32) \
ENCRYPTION_PASSPHRASE=$(openssl rand -hex 24) \
DESK_EMAIL=desk@example.test \
DESK_INITIAL_PASSWORD="$DESK_PASSWORD" \
"<checkout>/target/debug/backend"
```

Replace `<checkout>` with the path to this repository. Sign in at `http://127.0.0.1:3100` as `desk@example.test` with the password the script printed. Stop the server with Ctrl-C and delete `$WORK` when you are done.

The Playwright suite does the same automatically. It builds both apps, starts the backend on a temporary `DATA_DIR`, and deletes the folder afterwards:

```bash
cd e2e
npm ci
npx playwright install chromium
npm test
```

## Stopping the server and backing up

Stop the server with Ctrl-C or SIGTERM. On Windows, Ctrl-Break, closing the console window, and a machine shutdown also stop it cleanly. It lets running requests finish for up to 10 seconds and then writes the write-ahead log into `support.db`. A daily job writes the log into `support.db` while the server runs.

While the server runs, recent changes can sit in `support.db-wal`, so copying `support.db` alone can lose them. Take a consistent copy with SQLite:

```bash
sqlite3 /path/to/support.db "VACUUM INTO '/path/to/backups/support-2026-11-17.db'"
```

Back up `uploads/` too, because attachments are stored there as files. Keep `.env` in a separate place. Without `ENCRYPTION_PASSPHRASE` and `ENCRYPTION_SALT`, the encrypted fields cannot be read. If you cannot run `sqlite3`, stop the server and copy the whole data folder.

## Environment variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `DATA_DIR` | no | the folder the server starts in | Holds `support.db`, `uploads/`, `exports/`, and `logs/`. Without it, the database is `data/support.db`. A relative path resolves against the folder the server starts in. |
| `DATABASE_URL` | no | `DATA_DIR/support.db`, or `data/support.db` without `DATA_DIR` | An explicit SQLite URL. It changes the database location only. |
| `STATIC_DIR` | no | `frontend/dist`, found as described above | The built frontend, served at `/`. |
| `BIND_ADDR` | no | `127.0.0.1:3000` | TCP address to listen on. |
| `BASE_URL` | no | `http://` plus `BIND_ADDR` | Public URL used in magic links. With `COOKIE_SECURE=true`, a value that starts with `http://` stops the server at startup. |
| `JWT_SECRET` | yes | none | HS256 signing key, at least 32 bytes. |
| `ACCESS_TOKEN_TTL_SECS` | no | `900` | Access token lifetime. |
| `REFRESH_TOKEN_TTL_SECS` | no | `604800` | Refresh token lifetime. |
| `SCOPED_TOKEN_TTL_SECS` | no | `86400` | Lifetime of the access token issued when a magic link is exchanged. |
| `MAGIC_LINK_TTL_SECS` | no | `86400` | How long an unused magic link stays valid. |
| `COOKIE_SECURE` | no | `true` | Adds `Secure` to the refresh cookie. Set `false` only for plain HTTP on localhost. |
| `ENCRYPTION_PASSPHRASE` | yes | none | Passphrase for the encryption key. |
| `ENCRYPTION_SALT` | yes | none | Hex salt for the encryption key, at least 32 hex characters. |
| `EMAIL_HASH_SALT` | yes | none | Hex salt for the email lookup hash. |
| `DESK_EMAIL` | no | `desk@local` | Email of the desk account. On any start where no user has this email, the server creates the account. |
| `DESK_INITIAL_PASSWORD` | no | `changeme` | Password given to the desk account when the server creates it. |
| `AUTO_PURGE_ARCHIVED_CLIENTS` | no | `false` | When `true`, a daily job permanently deletes clients 30 days after archiving. When `false`, the job only logs a warning. |
| `SMTP_HOST` | no | none | SMTP server. Email is off when it is not set. |
| `SMTP_PORT` | no | `587` | SMTP port. |
| `SMTP_USER` | no | none | SMTP user name. |
| `SMTP_PASSWORD` | no | none | SMTP password. |
| `SMTP_FROM` | no | `SMTP_USER` | Sender address. |
| `SMTP_TLS` | no | `starttls` | `starttls`, or `none` for plaintext SMTP on a development machine. |
| `RATE_LIMIT_AUTH_RPS` | no | `5` | Requests per second per IP address on sign-in routes. |
| `RATE_LIMIT_AUTH_BURST` | no | `10` | Burst size for the same limit. |
| `RATE_LIMIT_REPORT_RPS` | no | `0.2` | Requests per second per IP address on the report route. |
| `RATE_LIMIT_REPORT_BURST` | no | `3` | Burst size for the same limit. |
| `PDF_WORKER_PATH` | no | `backend/pdf-worker.js` in the build checkout | Path to the PDF worker script. |
| `NODE_BIN` | no | `node` | Node executable for the PDF worker. |
| `PDF_TIMEOUT_SECS` | no | `30` | A render that runs longer returns an error and the server stops the render worker process. |
| `PDF_NO_SANDBOX` | no | unset | `1` starts Chromium without its sandbox, for containers. |
| `PUPPETEER_EXECUTABLE_PATH` | no | the Chromium puppeteer downloaded | Use a different Chromium. |

## Sign-in and sessions

- `POST /auth/login` returns an access token and sets a `refresh_token` cookie with `HttpOnly`, `Path=/auth`, and `SameSite=Strict`.
- `POST /auth/refresh` replaces the refresh token. If a token that was already replaced is presented again, the server deletes all sessions of that user.
- Five failed passwords lock the account for 1 minute. The next failures lock it for 5 minutes, 15 minutes, and 1 hour. The ninth failure locks the account until the desk unlocks it, or until the user exchanges a magic link.
- `PATCH /auth/password` works for any full session. It deletes all sessions of that user, revokes the user's outstanding magic-link tokens, and returns new tokens.
- `POST /auth/magic` exchanges a magic link for an access token. It sets no refresh cookie. A link for one ticket gives a limited session, scoped for tickets: the ticket routes accept only that ticket. The same session can also list and open that client's invoices and download their PDFs. The desk routes and the password change reject it.
- `POST /auth/magic-request` always answers with the same message, whether or not the email is registered.
- The sign-in routes (`/auth/login`, `/auth/refresh`, `/auth/magic`, `/auth/magic-request`) are limited per IP address by the `RATE_LIMIT_AUTH_*` variables.

Passwords need 8 to 128 characters, cannot be only whitespace, and cannot be on the built-in list of common passwords.

## Ticket status

| From | Action | To |
|---|---|---|
| `open` | acknowledge | `acknowledged` |
| `open` | pend | `pending` |
| `pending` | acknowledge | `acknowledged` |
| `acknowledged` | close | `closed` |
| `closed` | reopen | `open` |

`transition()` in `backend/src/ticket_status.rs` rejects every other combination. A message posted on a closed ticket reopens it. When the desk creates a ticket, it can set a different initial status.

## Archiving and deleting clients

- Archiving a client hides the client and their tickets, and deletes their refresh sessions. Access tokens already issued keep working until they expire. A magic link that has not been exchanged is refused at exchange.
- Restoring works for 30 days after archiving.
- Permanent delete needs an earlier export of the client and the confirmation text `permanently delete <client email>`. The server writes a final export, then deletes in one transaction the client, tickets, thread entries, internal notes, draft invoices, sub-clients, sessions, magic links, and sign-in events. It then removes the upload folders of those tickets.
- Invoices that are not drafts stay in the database with no client. Their recurrence is turned off.
- Without `AUTO_PURGE_ARCHIVED_CLIENTS=true`, nothing is deleted automatically. The server logs the ids of clients past the 30 days, and the desk deletes them by hand.

## Data protection

Encrypted with AES-256-GCM, with a random nonce per value:

- client email, address lines, PIN number, contact person, and phone
- ticket thread message bodies
- internal note bodies

Stored as plain text:

- the `name` of every user, sub-client names, ticket titles, descriptions, and categories
- invoice fields, including every `billed_to_*` field, line items, and notes
- the desk profile, including payment details
- attachment files in `uploads/`
- export files in `exports/`, which contain decrypted message bodies and the client email

Lookups by email use an Argon2id hash of the address, stored in `users.email_hash`. Refresh tokens and magic link tokens are stored as SHA-256 hashes.

The server logs email addresses and IP addresses of failed sign-ins, including sign-ins to locked or archived accounts, and IP addresses of successful sign-ins. At startup it also logs the desk email. Log files are in `logs/`. A daily job deletes log files that have not changed for 30 days.

Export files are deleted after download. An hourly job deletes export files older than 24 hours. The final export written before a permanent delete is subject to the same hourly job.

Notification emails contain the recipient name and the ticket title, not the message text. A sign-in alert email contains the IP address of the sign-in.

[docs/PRIVACY-NOTICE.md](docs/PRIVACY-NOTICE.md) is a template privacy notice. [docs/INCIDENT-RESPONSE.md](docs/INCIDENT-RESPONSE.md) is a template breach response plan.

## Security headers

The server adds these headers to responses that do not already set them:

| Header | Value |
|---|---|
| `X-Frame-Options` | `DENY` |
| `X-Content-Type-Options` | `nosniff` |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' blob: data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'` |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` |

## Tests

| Part | Command |
|---|---|
| Backend | `cargo fmt --check`, `cargo clippy --all-targets -- -D warnings`, `cargo test --locked` |
| Frontend, in `frontend/` | `npm run lint`, `npm test`, `npm run build` |
| End to end, in `e2e/` | `npm test` |
| Repository checks | `node scripts/check-markdown-allowlist.mjs` and `node --test scripts/*.test.mjs` |

## Licence

Lodgr is released under the GNU Affero General Public License, version 3 (AGPL-3.0-only). The full text is in [LICENSE](LICENSE). If you run a modified version as a service that other people use over a network, you must offer them the source of your modified version under the same licence.
