import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, desk } from '../support/helpers';
import { seed, utcDay, type Seeded } from '../support/seed';
import type { Page } from '@playwright/test';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = process.env.SHOTS_DIR ?? path.resolve(here, '..', 'results', 'shots', 'front-office');

const WIDTHS = [
  { name: '1440', width: 1440, height: 900 },
  { name: '390', width: 390, height: 844 },
] as const;
const THEMES = ['light', 'dark'] as const;

test.describe.serial('Front Office screenshots', () => {
  let data: Seeded;

  test.beforeAll(async () => {
    fs.mkdirSync(outDir, { recursive: true });
    data = await seed('Shots');
  });

  async function signedIn(browser: import('@playwright/test').Browser, baseURL: string | undefined, width: number, height: number, theme: string, emptyList = false): Promise<Page> {
    const context = await browser.newContext({ baseURL, viewport: { width, height } });
    await context.addInitScript((t) => localStorage.setItem('lodgr.theme', t), theme);
    const offset = new Date(`${utcDay(0)}T23:30:00Z`).getTime() - Date.now();
    await context.addInitScript((shift) => {
      const RealDate = Date;
      class ShiftedDate extends RealDate {
        constructor(...args: ConstructorParameters<typeof Date>) {
          if (args.length === 0) super(RealDate.now() + shift);
          else super(...args);
        }
        static now(): number {
          return RealDate.now() + shift;
        }
      }
      window.Date = ShiftedDate as DateConstructor;
    }, offset);
    const page = await context.newPage();
    if (emptyList) {
      await page.route(/\/tickets\?page=/, (route) =>
        route.request().method() === 'GET'
          ? route.fulfill({ json: { tickets: [], total: 0, page: 1, limit: 50 } })
          : route.continue(),
      );
    }
    await page.goto('/login');
    await page.getByPlaceholder('desk@local').fill(desk.email);
    await page.locator('input[type="password"]').fill(desk.password);
    await page.getByRole('button', { name: /sign in/i }).click();
    if (emptyList) await page.getByText('Nothing in the queue.').waitFor();
    else await page.getByRole('list', { name: 'Tickets' }).waitFor();
    return page;
  }

  const nav = (page: Page, name: string) =>
    page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click();

  const invoicesReady = (page: Page) =>
    page.getByTestId('invoice-amount').first().or(page.getByRole('list', { name: 'Invoices' })).waitFor();

  async function snap(page: Page, name: string): Promise<void> {
    await page.waitForTimeout(700);
    const size = page.viewportSize();
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    if (size) await page.setViewportSize({ width: size.width, height: Math.max(size.height, height) });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(outDir, `${name}.png`) });
    if (size) await page.setViewportSize(size);
  }

  for (const w of WIDTHS) {
    for (const theme of THEMES) {
      test(`screens at ${w.name} in ${theme}`, async ({ browser, baseURL }) => {
        test.setTimeout(120_000);
        const page = await signedIn(browser, baseURL, w.width, w.height, theme);

        await nav(page, 'Invoices');
        await invoicesReady(page);
        await nav(page, 'Tickets');
        await page.getByRole('list', { name: 'Tickets' }).waitFor();
        await snap(page, `tickets-${w.name}-${theme}`);

        await page.getByRole('list', { name: 'Tickets' }).getByRole('link', { name: /Checkout page returns 500/ }).click();
        await page.getByRole('heading', { name: 'Checkout page returns 500' }).waitFor();
        await page.getByRole('list', { name: 'Conversation' }).waitFor();
        await snap(page, `ticket-detail-${w.name}-${theme}`);

        if (w.name === '1440' && theme === 'light') {
          await page.getByRole('tab', { name: 'Internal note' }).click();
          await snap(page, `ticket-detail-note-tab-${w.name}-${theme}`);
          await page.getByRole('tab', { name: 'Reply' }).click();
          await page.getByRole('button', { name: 'Queue' }).click();
          await page.getByRole('dialog', { name: 'Queue' }).waitFor();
          await snap(page, `ticket-detail-queue-${w.name}-${theme}`);
          await page.keyboard.press('Escape');
        }
        if (w.name === '390' && theme === 'dark') {
          await page.getByRole('button', { name: 'Ticket actions' }).click();
          await page.getByRole('menuitem', { name: 'Acknowledge' }).waitFor();
          await snap(page, `ticket-detail-actions-menu-${w.name}-${theme}`);
          await page.keyboard.press('Escape');
          await page.getByRole('button', { name: 'Queue' }).click();
          await page.getByRole('dialog', { name: 'Queue' }).waitFor();
          await snap(page, `ticket-detail-queue-${w.name}-${theme}`);
          await page.keyboard.press('Escape');
        }

        await nav(page, 'Invoices');
        await invoicesReady(page);
        if (w.name === '1440') {
          const row = page.getByRole('row').filter({ hasText: '69,600' }).first();
          await row.getByRole('button').first().click();
          await page.getByRole('region', { name: /^Invoice INV-/ }).waitFor();
        } else {
          await page.getByRole('list', { name: 'Invoices' }).getByRole('button').filter({ hasText: '69,600' }).click();
          await page.getByRole('dialog').getByRole('region').waitFor();
        }
        await snap(page, `invoices-${w.name}-${theme}`);

        await page.context().close();
      });
    }
  }

  test('empty, error, palette and void states at 1440 in light', async ({ browser, baseURL }) => {
    test.setTimeout(120_000);
    const emptyPage = await signedIn(browser, baseURL, 1440, 900, 'light', true);
    await snap(emptyPage, 'tickets-empty-1440-light');
    await emptyPage.context().close();

    const page = await signedIn(browser, baseURL, 1440, 900, 'light');
    await page.keyboard.press('Control+k');
    await page.getByRole('dialog').waitFor();
    await page.keyboard.type('check');
    await snap(page, 'palette-open-1440-light');
    await page.keyboard.press('Escape');

    await nav(page, 'Invoices');
    await invoicesReady(page);
    const sent = page.getByRole('row').filter({ hasText: 'Sent' }).first();
    await sent.getByRole('button').first().click();
    await page.getByRole('region', { name: /^Invoice INV-/ }).getByRole('button', { name: 'Void', exact: true }).click();
    await page.getByRole('alertdialog').waitFor();
    await snap(page, 'invoices-void-confirm-1440-light');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancel' }).click();

    await page.context().close();

    const failing = await signedIn(browser, baseURL, 1440, 900, 'light');
    await failing.route('**/admin/invoices', (route) =>
      route.request().method() === 'GET' ? route.fulfill({ status: 500, json: { error: 'The server could not list invoices.' } }) : route.continue(),
    );
    await nav(failing, 'Invoices');
    await failing.getByText("Couldn't load invoices.").waitFor({ timeout: 30_000 });
    await snap(failing, 'invoices-error-1440-light');
    await failing.context().close();
  });
});
