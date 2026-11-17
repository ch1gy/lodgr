import { test, expect, shot, desk } from '../support/helpers';
import type { Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// backend/pdf-worker.js requires ../../Contract/node_modules/puppeteer.
const repoDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const pdfWorkerDependencyPresent = fs.existsSync(
  path.resolve(repoDir, '..', 'Contract', 'node_modules', 'puppeteer'),
);

// The desk's working day, start to finish, in one browser session. The tests
// run in order and share one signed-in page, because each flow builds on the
// previous one (a client is added, a ticket is filed for it, and so on).
//
// Direct navigation to /tickets/:id is not used: until the API moves under
// /api (audit item F1) a reload on that URL returns the API's JSON 401, so
// detail pages are reached by clicking, as a user does.

test.describe.serial('desk workflow', () => {
  let page: Page;

  test.beforeAll(async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } });
    page = await context.newPage();
  });

  test.afterAll(async () => {
    await page.context().close();
  });

  // ── Sign in ────────────────────────────────────────────────────────────────

  test('a wrong password shows an error and keeps the form', async () => {
    await page.goto('/login');
    await page.getByPlaceholder('desk@local').fill(desk.email);
    await page.locator('input[type="password"]').fill('definitely-not-the-password');
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page.locator('.lg-login__error')).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
    // The page was not reloaded: what was typed is still there.
    await expect(page.getByPlaceholder('desk@local')).toHaveValue(desk.email);
    await shot(page, 'login-wrong-password');
  });

  test('the desk signs in and lands on the ticket list', async () => {
    await page.locator('input[type="password"]').fill(desk.password);
    await page.getByRole('button', { name: /sign in/i }).click();

    await expect(page).toHaveURL(/\/tickets$/);
    await expect(page.locator('.lg-row').first()).toBeVisible();
    await shot(page, 'ticket-list');
  });

  // ── Ticket list ────────────────────────────────────────────────────────────

  // A desk row for an open ticket has an extra selection checkbox that a closed
  // row lacks. It must not shift the grid: both rows lay out identically.
  for (const [label, size] of [
    ['desktop', { width: 1440, height: 900 }],
    ['phone', { width: 390, height: 844 }],
  ] as const) {
    test(`open and closed ticket rows lay out the same on ${label}`, async () => {
      await page.setViewportSize(size);
      const open = page.locator('a.lg-row', { hasText: 'Seed website down' });
      const closed = page.locator('a.lg-row', { hasText: 'Seed finished job' });
      await expect(open).toBeVisible();
      await expect(closed).toBeVisible();

      const box = async (row: typeof open, sel: string) => {
        const b = await row.locator(sel).first().boundingBox();
        if (!b) throw new Error(`${sel} has no box`);
        return b;
      };
      const [oT, cT] = [await box(open, '.lg-row__title'), await box(closed, '.lg-row__title')];
      const [oR, cR] = [await open.boundingBox(), await closed.boundingBox()];

      // Same title column: same left edge and width (the title is not squeezed).
      expect(Math.abs(oT.x - cT.x)).toBeLessThan(2);
      expect(Math.abs(oT.width - cT.width)).toBeLessThan(2);
      expect(oT.width).toBeGreaterThan(size.width > 800 ? 250 : 200);
      // The arrow does not wrap onto its own line: the rows are about as tall.
      expect(Math.abs((oR?.height ?? 0) - (cR?.height ?? 0))).toBeLessThan(12);
      await shot(page, `ticket-rows-${label}`);
      await page.setViewportSize({ width: 1440, height: 900 });
    });
  }

  test('clicking an open ticket opens it', async () => {
    const row = page.locator('a.lg-row', { hasText: 'Seed website down' });
    await expect(row).toBeVisible();
    await row.click();

    await expect(page).toHaveURL(/\/tickets\/[0-9a-f-]{36}$/);
    await expect(page.getByRole('heading', { name: 'Seed website down' })).toBeVisible();
    await shot(page, 'ticket-detail');
    await page.getByRole('button', { name: /← tickets/i }).click();
    await expect(page).toHaveURL(/\/tickets$/);
  });

  // ── Clients ────────────────────────────────────────────────────────────────

  const clientName = 'E2E Test Co';
  const clientEmail = 'e2e-test-co@example.test';
  const ticketTitle = 'E2E printer offline';

  test('the desk adds a client', async () => {
    await page.getByRole('link', { name: 'Clients', exact: true }).click();
    await expect(page).toHaveURL(/\/clients$/);
    await page.getByRole('button', { name: /\+ new client/i }).click();

    const modal = page.getByRole('dialog', { name: 'Admit a new client' });
    await modal.getByPlaceholder('e.g. Bahari Property Co.').fill(clientName);
    await modal.getByPlaceholder('office@example.com').fill(clientEmail);
    await modal.getByPlaceholder('Paste from the generator').fill('E2e-Client-Pass-4172-xQ!');
    await shot(page, 'client-new-form');
    await modal.getByRole('button', { name: /admit client/i }).click();

    await expect(modal).toBeHidden();
    await expect(page.getByText(clientName).first()).toBeVisible();
    await shot(page, 'clients-after-add');
  });

  // ── Tickets ────────────────────────────────────────────────────────────────

  test('the desk files a ticket for that client', async () => {
    await page.getByRole('link', { name: 'Tickets', exact: true }).click();
    await expect(page).toHaveURL(/\/tickets$/);
    await page.getByRole('button', { name: /\+ new ticket/i }).first().click();

    const modal = page.getByRole('dialog', { name: 'Open a new ticket' });
    await modal.getByPlaceholder(/Outlook calendar invites/).fill(ticketTitle);
    await modal.getByPlaceholder(/What's happening/).fill('The office printer shows offline for everyone since Monday.');
    await modal.getByPlaceholder(/Search by name or email/).fill('E2E Test');
    await modal.getByRole('button', { name: new RegExp(clientName) }).first().click();
    await shot(page, 'ticket-new-form');
    await modal.locator('button[type="submit"]').click();

    // Filing a ticket takes the desk straight to it.
    await expect(modal).toBeHidden({ timeout: 30_000 });
    await expect(page).toHaveURL(/\/tickets\/[0-9a-f-]{36}$/);
    await expect(page.getByRole('heading', { name: ticketTitle })).toBeVisible();
    await expect(page.getByText(clientName).first()).toBeVisible();
    await shot(page, 'ticket-filed');

    await page.getByRole('button', { name: /← tickets/i }).click();
    await expect(page.locator('a.lg-row', { hasText: ticketTitle })).toBeVisible();
    await shot(page, 'ticket-list-after-filing');
  });

  test('the desk replies with an attachment and downloads it', async () => {
    await page.locator('a.lg-row', { hasText: ticketTitle }).click();
    await expect(page.getByRole('heading', { name: ticketTitle })).toBeVisible();

    const fileText = 'attachment body from the e2e suite';
    await page.getByPlaceholder('Write a reply…').fill('Sending the diagnostics file now.');
    await page.locator('.lg-composer input[type="file"]').setInputFiles({
      name: 'e2e-notes.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(fileText),
    });
    await page.getByRole('button', { name: /send reply/i }).click();

    await expect(page.getByText('Sending the diagnostics file now.')).toBeVisible();
    const attachment = page.getByRole('button', { name: /e2e-notes\.txt/ });
    await expect(attachment).toBeVisible();
    await shot(page, 'ticket-reply-with-attachment');

    const [download] = await Promise.all([page.waitForEvent('download'), attachment.click()]);
    expect(download.suggestedFilename()).toBe('e2e-notes.txt');
    const stream = await download.createReadStream();
    const chunks: Buffer[] = [];
    for await (const c of stream) chunks.push(c as Buffer);
    expect(Buffer.concat(chunks).toString()).toBe(fileText);
  });

  // ── Invoices ───────────────────────────────────────────────────────────────

  const row = (number: string) => page.locator('.lg-inv-row', { hasText: number });
  // A row's expanded details are its next sibling; several rows can be open at once.
  const details = (number: string) => row(number).locator('xpath=..').locator('.lg-inv-exp');

  async function createInvoice(opts: { recurring?: boolean }): Promise<void> {
    await page.getByRole('button', { name: /\+ new invoice/i }).click();
    const modal = page.getByRole('dialog', { name: 'New invoice' });
    await modal.getByPlaceholder('Search by name…').fill('E2E Test');
    await modal.getByRole('button', { name: new RegExp(clientName) }).first().click();
    await modal.getByPlaceholder('Item name').fill('E2E consulting');
    await modal.locator('input[type="number"][min="0"][step="1"]').fill('12000');
    if (opts.recurring) {
      await modal.getByRole('button', { name: 'Recurring invoice' }).click();
      // The next date defaults to the issued date plus the interval.
      await expect(modal.locator('input[type="date"]').last()).not.toHaveValue('');
    }
    await shot(page, opts.recurring ? 'invoice-new-recurring-form' : 'invoice-new-form');
    await modal.getByRole('button', { name: /create draft/i }).click();
    await expect(modal).toBeHidden();
  }

  test('the desk creates an invoice', async () => {
    await page.getByRole('link', { name: 'Invoices', exact: true }).click();
    await expect(page).toHaveURL(/\/invoices$/);
    await createInvoice({});
    await expect(row('INV-0001')).toContainText('Draft');
    await shot(page, 'invoices-after-create');
  });

  test('the invoice PDF downloads', async () => {
    // Audit item I4 (batch 3): pdf-worker.js loads puppeteer from
    // ../../Contract/node_modules, a folder outside this repo, so the server can
    // only render a PDF on a machine that happens to have it. Where that folder
    // is missing (CI, any fresh checkout) this step is an expected failure; where
    // it exists the step must pass. Drop the condition when I4 lands.
    test.fail(!pdfWorkerDependencyPresent, 'I4: PDF worker depends on ../../Contract');
    test.setTimeout(60_000);

    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 20_000 }),
      row('INV-0001').getByRole('button', { name: /download/i }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('invoice-INV-0001.pdf');
  });

  test('the desk sends the invoice, then voids it after a confirmation', async () => {
    await row('INV-0001').click(); // expand
    await details('INV-0001').getByRole('button', { name: 'Sent', exact: true }).click();
    await expect(row('INV-0001').locator('.lg-inv-c-status')).toHaveText('Sent');
    await shot(page, 'invoice-sent');

    // Cancelling the confirmation leaves it sent.
    await row('INV-0001').getByRole('button', { name: 'Void', exact: true }).click();
    const confirm = page.getByRole('dialog', { name: /void INV-0001/i });
    await expect(confirm).toBeVisible();
    await shot(page, 'invoice-void-confirm');
    await confirm.getByRole('button', { name: 'Cancel' }).click();
    await expect(confirm).toBeHidden();
    await expect(row('INV-0001').locator('.lg-inv-c-status')).toHaveText('Sent');

    // Confirming voids it.
    await row('INV-0001').getByRole('button', { name: 'Void', exact: true }).click();
    await page.getByRole('dialog', { name: /void INV-0001/i }).getByRole('button', { name: /^void/i }).click();
    await expect(row('INV-0001').locator('.lg-inv-c-status')).toHaveText('Void');
    await shot(page, 'invoice-voided');
  });

  test('the desk sets and then stops recurrence on a sent invoice', async () => {
    await createInvoice({ recurring: true });
    await expect(row('INV-0002')).toBeVisible();
    await row('INV-0002').click(); // expand
    await details('INV-0002').getByRole('button', { name: 'Sent', exact: true }).click();
    await expect(row('INV-0002').locator('.lg-inv-c-status')).toHaveText('Sent');

    // Change the schedule.
    await row('INV-0002').getByRole('button', { name: /recurrence/i }).click();
    let modal = page.getByRole('dialog', { name: 'Invoice recurrence' });
    await modal.getByRole('button', { name: 'Quarterly' }).click();
    await modal.locator('input[type="date"]').fill('2030-01-15');
    await shot(page, 'invoice-recurrence-edit');
    await modal.getByRole('button', { name: 'Save' }).click();
    await expect(modal).toBeHidden();
    await expect(details('INV-0002')).toContainText('Recurring quarterly');
    await expect(details('INV-0002')).toContainText('2030-01-15');
    await shot(page, 'invoice-recurrence-set');

    // Stop it.
    await row('INV-0002').getByRole('button', { name: /recurrence/i }).click();
    modal = page.getByRole('dialog', { name: 'Invoice recurrence' });
    await modal.getByRole('button', { name: 'Recurring invoice' }).click();
    await expect(modal).toContainText('Saving will stop');
    await modal.getByRole('button', { name: 'Save' }).click();
    await expect(modal).toBeHidden();
    await expect(row('INV-0002').getByRole('button', { name: /recurrence/i })).toHaveCount(0);
    await expect(details('INV-0002')).not.toContainText('Recurring');
    await shot(page, 'invoice-recurrence-stopped');
  });

  // ── Other pages load ───────────────────────────────────────────────────────

  test('Clients, Reports and Settings load', async () => {
    await page.getByRole('link', { name: 'Clients', exact: true }).click();
    await expect(page.getByRole('heading', { name: /the roster/i })).toBeVisible();
    await expect(page.getByText(clientName).first()).toBeVisible();
    await shot(page, 'page-clients');

    await page.getByRole('link', { name: 'Reports', exact: true }).click();
    await expect(page.getByRole('heading', { name: /a period/i })).toBeVisible();
    await shot(page, 'page-reports');

    await page.getByRole('link', { name: 'Settings', exact: true }).click();
    await expect(page.getByText('Settings', { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/Desk profile/).first()).toBeVisible();
    await shot(page, 'page-settings');
  });
});
