import { test as base, expect, type Download, type Page } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export { expect };

const resultsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'results');

// The server's port is only known once global setup has run, so the base URL
// comes from the environment rather than from playwright.config.ts.
export const test = base.extend({
  baseURL: async ({}, use) => {
    await use(process.env.E2E_BASE_URL);
  },
});

let step = 0;

/** Full-page screenshot, numbered in the order the steps run. */
export async function shot(page: Page, name: string): Promise<void> {
  step += 1;
  const file = `${String(step).padStart(2, '0')}-${name}.png`;
  await page.screenshot({ path: path.join(resultsDir, 'screenshots', file), fullPage: true });
}

/** Keeps a downloaded file next to the screenshots, so a reviewer can open it. */
export async function keep(download: Download, name: string): Promise<void> {
  await download.saveAs(path.join(resultsDir, name));
}

export async function withinMs<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} did not happen within ${ms} ms`)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

export const desk = {
  get email(): string {
    return process.env.E2E_DESK_EMAIL ?? '';
  },
  get password(): string {
    return process.env.E2E_DESK_PASSWORD ?? '';
  },
};
