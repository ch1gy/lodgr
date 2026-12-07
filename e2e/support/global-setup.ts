// Builds the app, starts the real backend on throwaway data, and seeds it
// through the API. Nothing here ever touches a real database: the backend gets
// a fresh DATA_DIR inside the OS temp folder, throwaway secrets, no SMTP
// settings, and a port the OS picked.
//
// Set E2E_SKIP_BUILD=1 to reuse an existing frontend/dist and target/debug build.

import { execSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const e2eDir = path.resolve(here, '..');
const repoDir = path.resolve(e2eDir, '..');
const resultsDir = path.join(e2eDir, 'results');

function run(cmd: string, cwd: string): void {
  console.log(`[e2e] ${cmd}   (in ${path.relative(repoDir, cwd) || '.'})`);
  execSync(cmd, { cwd, stdio: 'inherit' });
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address() as net.AddressInfo;
      srv.close(() => resolve(port));
    });
  });
}

async function waitForHealth(base: string, getExitCode: () => number | null): Promise<void> {
  const deadline = Date.now() + 180_000;
  while (Date.now() < deadline) {
    const code = getExitCode();
    if (code !== null) throw new Error(`backend exited early with code ${code}`);
    try {
      const r = await fetch(`${base}/health`);
      if (r.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('backend did not become healthy within 180 s');
}

async function api<T>(base: string, method: string, url: string, token?: string, body?: unknown): Promise<T> {
  const r = await fetch(`${base}${url}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`${method} ${url} -> ${r.status} ${await r.text()}`);
  return (r.status === 204 ? undefined : await r.json()) as T;
}

export default async function globalSetup(): Promise<() => Promise<void>> {
  fs.rmSync(path.join(resultsDir, 'screenshots'), { recursive: true, force: true });
  fs.mkdirSync(path.join(resultsDir, 'screenshots'), { recursive: true });

  if (!process.env.E2E_SKIP_BUILD) {
    if (!fs.existsSync(path.join(repoDir, 'frontend', 'node_modules'))) {
      run('npm ci', path.join(repoDir, 'frontend'));
    }
    run('npm run build', path.join(repoDir, 'frontend'));
    run('cargo build -p backend', repoDir);
    // puppeteer, which prints the PDFs, with its Chromium (a few hundred MB, once).
    if (!fs.existsSync(path.join(repoDir, 'backend', 'node_modules', 'puppeteer'))) {
      run('npm ci', path.join(repoDir, 'backend'));
    }
  }

  const bin = path.join(repoDir, 'target', 'debug', process.platform === 'win32' ? 'backend.exe' : 'backend');
  if (!fs.existsSync(bin)) throw new Error(`backend binary not found at ${bin}`);
  const staticDir = path.join(repoDir, 'frontend', 'dist');
  if (!fs.existsSync(path.join(staticDir, 'index.html'))) throw new Error(`no frontend build at ${staticDir}`);

  // Throwaway working area, safe to delete wholesale afterwards.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lodgr-e2e-'));
  const dataDir = path.join(tmp, 'data');
  const workDir = path.join(tmp, 'work');
  fs.mkdirSync(workDir);

  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const deskEmail = 'e2e-desk@example.test';
  const deskPassword = `E2e-${randomBytes(9).toString('hex')}-Aa1!`;

  // Start from the current environment (PATH etc.) but drop anything that could
  // point the server at real data or real mail.
  const env: NodeJS.ProcessEnv = { ...process.env };
  const drop = /^(SMTP_|DATA_DIR$|DATABASE_URL$|STATIC_DIR$|JWT_|ENCRYPTION_|EMAIL_HASH_|DESK_|BASE_URL$|BIND_ADDR$|COOKIE_SECURE$|AUTO_PURGE_|RATE_LIMIT_)/;
  for (const k of Object.keys(env)) {
    if (drop.test(k)) delete env[k];
  }
  Object.assign(env, {
    DATA_DIR: dataDir,
    STATIC_DIR: staticDir,
    BIND_ADDR: `127.0.0.1:${port}`,
    BASE_URL: base,
    COOKIE_SECURE: 'false', // plain http on localhost
    JWT_SECRET: randomBytes(32).toString('hex'),
    EMAIL_HASH_SALT: randomBytes(32).toString('hex'),
    ENCRYPTION_PASSPHRASE: randomBytes(24).toString('hex'),
    ENCRYPTION_SALT: randomBytes(32).toString('hex'),
    DESK_EMAIL: deskEmail,
    DESK_INITIAL_PASSWORD: deskPassword,
    RATE_LIMIT_AUTH_RPS: '50',
    RATE_LIMIT_AUTH_BURST: '100',
  });

  const logPath = path.join(tmp, 'server.log');
  const logFd = fs.openSync(logPath, 'w');
  const child = spawn(bin, [], { cwd: workDir, env, stdio: ['ignore', logFd, logFd] });
  let exitCode: number | null = null;
  child.on('exit', (code) => {
    exitCode = code ?? -1;
  });
  console.log(`[e2e] backend pid ${child.pid} on ${base}, data in ${dataDir}`);

  const teardown = async () => {
    if (exitCode === null) child.kill();
    await new Promise((r) => setTimeout(r, 500));
    try {
      fs.copyFileSync(logPath, path.join(resultsDir, 'server.log'));
    } catch {
      /* best effort */
    }
    // Only ever remove the folder this run created.
    if (path.basename(tmp).startsWith('lodgr-e2e-') && path.dirname(tmp) === os.tmpdir()) {
      fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
    }
  };

  try {
    await waitForHealth(base, () => exitCode);

    // Seed: one client with an open and a closed ticket, through the API.
    const login = await api<{ access_token: string }>(base, 'POST', '/auth/login', undefined, {
      email: deskEmail,
      password: deskPassword,
    });
    const token = login.access_token;
    const client = await api<{ id: string }>(base, 'POST', '/admin/clients', token, {
      name: 'Seed Client Ltd',
      email: 'seed-client@example.test',
      password: `Seed-${randomBytes(9).toString('hex')}-Aa1!`,
    });
    await api(base, 'POST', '/tickets', token, {
      title: 'Seed website down',
      description: 'The marketing site returns a 502 since this morning.',
      priority: 'high',
      client_id: client.id,
    });
    await api(base, 'POST', '/tickets', token, {
      title: 'Seed finished job',
      description: 'Already resolved, kept for the closed-row layout.',
      client_id: client.id,
      initial_status: 'closed',
    });
  } catch (e) {
    await teardown();
    throw e;
  }

  Object.assign(process.env, {
    E2E_BASE_URL: base,
    E2E_DESK_EMAIL: deskEmail,
    E2E_DESK_PASSWORD: deskPassword,
  });

  return teardown;
}
