import { test, expect, shot, keep, desk, withinMs } from '../support/helpers';
import type { Download, Page } from '@playwright/test';

async function readDownload(download: Download): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of await download.createReadStream()) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
}

// The desk's working day, start to finish, in one browser session. The tests
// run in order and share one signed-in page, because each flow builds on the
// previous one (a client is added, a ticket is filed for it, and so on).
//
// Direct navigation to /tickets/:id is not used: until the API moves under
// /api (audit item F1) a reload on that URL returns the API's JSON 401, so
// detail pages are reached by clicking, as a user does.

test.describe.serial('desk workflow', () => {
  let page: Page;
  // Anything the production Content-Security-Policy blocks is logged to the
  // console; the last test asserts there was none.
  const cspViolations: string[] = [];

  test.beforeAll(async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } });
    context.on('console', (message) => {
      if (/Content Security Policy/i.test(message.text())) cspViolations.push(message.text());
    });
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
    await expect(page.getByRole('list', { name: 'Tickets' }).getByRole('link').first()).toBeVisible();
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
      const open = page.getByRole('list', { name: 'Tickets' }).getByRole('link', { name: /Seed website down/ });
      const closed = page.getByRole('list', { name: 'Tickets' }).getByRole('link', { name: /Seed finished job/ });
      await expect(open).toBeVisible();
      await expect(closed).toBeVisible();

      const box = async (row: typeof open, sel: string) => {
        const b = await row.locator(sel).first().boundingBox();
        if (!b) throw new Error(`${sel} has no box`);
        return b;
      };
      const [oT, cT] = [await box(open, '[data-testid="ticket-title"]'), await box(closed, '[data-testid="ticket-title"]')];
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
    const row = page.getByRole('list', { name: 'Tickets' }).getByRole('link', { name: /Seed website down/ });
    await expect(row).toBeVisible();
    await row.click();

    await expect(page).toHaveURL(/\/tickets\/[0-9a-f-]{36}$/);
    await expect(page.getByRole('heading', { name: 'Seed website down' })).toBeVisible();
    await shot(page, 'ticket-detail');
    await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Tickets' }).click();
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
    await page.getByRole('button', { name: 'New ticket' }).first().click();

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

    await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Tickets' }).click();
    await expect(page.getByRole('list', { name: 'Tickets' }).getByRole('link', { name: new RegExp(ticketTitle) })).toBeVisible();
    await shot(page, 'ticket-list-after-filing');
  });

  test('the desk replies with an attachment and downloads it', async () => {
    await page.getByRole('list', { name: 'Tickets' }).getByRole('link', { name: new RegExp(ticketTitle) }).click();
    await expect(page.getByRole('heading', { name: ticketTitle })).toBeVisible();

    const fileText = 'attachment body from the e2e suite';
    await page.getByRole('textbox', { name: 'Reply text' }).fill('Sending the diagnostics file now.');
    await page.getByRole('form', { name: 'Reply' }).locator('input[type="file"]').setInputFiles({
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
    expect((await readDownload(download)).toString()).toBe(fileText);
  });

  // ── Desk profile ───────────────────────────────────────────────────────────

  const paymentDetails = 'Paybill 123456\nAccount: invoice number';
  const updatedDetails = 'Paybill 654321\nAccount: client name';
  const paymentDetailsField = () => page.getByPlaceholder(/Bank name and account number/);
  const saveProfileButton = () => page.getByRole('button', { name: /save profile/i });
  const deskProfileTab = () => page.locator('.lg-set__nav').getByRole('button', { name: /Desk profile/ });
  const deskProfileUrl = '**/admin/desk-profile';

  test('the desk saves payment details for its invoices', async () => {
    const openDeskProfile = async () => {
      await page.getByRole('link', { name: 'Settings', exact: true }).click();
      await deskProfileTab().click();
    };

    await openDeskProfile();
    await paymentDetailsField().fill(paymentDetails);
    await saveProfileButton().click();
    await expect(page.getByText('✓ Saved')).toBeVisible();

    // Leave and come back: the value was stored, not just kept in the form.
    await page.getByRole('link', { name: 'Tickets', exact: true }).click();
    await openDeskProfile();
    await expect(paymentDetailsField()).toHaveValue(paymentDetails);
    await shot(page, 'settings-payment-details');
  });

  test('a saved desk profile survives leaving and coming back while the refetch is slow', async () => {
    let release = () => {};
    const released = new Promise<void>((resolve) => (release = resolve));
    await page.getByRole('link', { name: 'Tickets', exact: true }).click();
    await page.getByRole('link', { name: 'Settings', exact: true }).click();
    await deskProfileTab().click();
    await expect(paymentDetailsField()).toHaveValue(paymentDetails);

    await page.route(deskProfileUrl, async (route) => {
      if (route.request().method() !== 'GET') return route.fallback();
      await released;
      await route.fallback();
    });
    try {
      await paymentDetailsField().fill(updatedDetails);
      await saveProfileButton().click();
      await expect(page.getByText('✓ Saved')).toBeVisible();

      await page.getByRole('link', { name: 'Tickets', exact: true }).click();
      await page.getByRole('link', { name: 'Settings', exact: true }).click();
      await deskProfileTab().click();
      await expect(paymentDetailsField()).toHaveValue(updatedDetails);
    } finally {
      release();
      await page.unroute(deskProfileUrl);
    }
  });

  test('the desk profile cannot be saved before it has loaded', async () => {
    let release = () => {};
    const released = new Promise<void>((resolve) => (release = resolve));
    let requested = () => {};
    const getSeen = new Promise<void>((resolve) => (requested = resolve));
    await page.route(deskProfileUrl, async (route) => {
      if (route.request().method() !== 'GET') return route.fallback();
      requested();
      await released;
      await route.fallback();
    });
    try {
      await page.goto('/settings');
      await deskProfileTab().click();
      await withinMs(getSeen, 10_000, 'the desk-profile GET');
      await expect(page.getByRole('heading', { name: /Invoice "From" info/ })).toBeVisible();
      await expect(saveProfileButton()).toHaveCount(0);
      await expect(page.getByRole('status').filter({ hasText: '— Loading the desk profile —' })).toBeVisible();
      await shot(page, 'settings-desk-profile-loading');

      release();
      await expect(paymentDetailsField()).toHaveValue(updatedDetails);
      await expect(saveProfileButton()).toBeEnabled();
    } finally {
      release();
      await page.unroute(deskProfileUrl);
    }
  });

  test('a desk profile that fails to load shows an error and cannot be saved', async () => {
    await page.route(deskProfileUrl, (route) =>
      route.request().method() === 'GET'
        ? route.fulfill({ status: 500, json: { error: 'internal server error' } })
        : route.fallback(),
    );
    try {
      await page.goto('/settings');
      await deskProfileTab().click();
      await expect(page.locator('.lg-set__body').getByRole('alert')).toHaveText(/Couldn't load the desk profile/);
      await expect(saveProfileButton()).toHaveCount(0);
      await expect(paymentDetailsField()).toHaveCount(0);
      await shot(page, 'settings-desk-profile-load-failed');
    } finally {
      await page.unroute(deskProfileUrl);
    }

    await page.getByRole('button', { name: /try again/i }).click();
    await expect(paymentDetailsField()).toHaveValue(updatedDetails);
    await expect(saveProfileButton()).toBeEnabled();
  });

  // ── Invoices ───────────────────────────────────────────────────────────────

  const row = (number: string) => page.getByRole('row', { name: new RegExp(number) }).first();
  const details = (number: string) => page.getByRole('region', { name: `Invoice ${number}` });
  async function expand(number: string): Promise<void> {
    const toggle = row(number).getByRole('button', { name: `Invoice ${number}` });
    if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
    await expect(details(number)).toBeVisible();
  }

  async function createInvoice(opts: { recurring?: boolean; vatPercent?: string }): Promise<void> {
    await page.getByRole('button', { name: 'New invoice' }).first().click();
    const modal = page.getByRole('dialog', { name: 'New invoice' });
    const vat = modal.locator('input[type="number"][step="0.1"]');
    await expect(vat).toHaveValue('0');
    await modal.getByPlaceholder('Search by name…').fill('E2E Test');
    await modal.getByRole('button', { name: new RegExp(clientName) }).first().click();
    await modal.getByPlaceholder('Item name').fill('E2E consulting');
    await modal.locator('input[type="number"][min="0"][step="1"]').fill('12000');
    if (opts.vatPercent) await vat.fill(opts.vatPercent);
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
    await createInvoice({ vatPercent: '16' });
    await expect(row('INV-0001')).toContainText('Draft');
    await expect(row('INV-0001').getByTestId('invoice-amount')).toHaveText('KES 13,920');
    await shot(page, 'invoices-after-create');
  });

  test('the invoice PDF downloads', async () => {
    await expand('INV-0001');
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 45_000 }),
      details('INV-0001').getByRole('button', { name: /download/i }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('invoice-INV-0001.pdf');
    expect((await readDownload(download)).subarray(0, 4).toString()).toBe('%PDF');
    await keep(download, 'invoice.pdf');
  });

  test('Preview opens the same PDF in a new tab', async () => {
    const [popup] = await Promise.all([
      page.waitForEvent('popup'),
      details('INV-0001').getByRole('button', { name: /preview/i }).click(),
    ]);
    // A windowed browser shows the PDF in the new tab; headless Chromium has no
    // PDF viewer and saves it from the blob: URL instead. Either way the tab
    // must receive a PDF from the app, not an error.
    const outcome = await Promise.any([
      popup.waitForEvent('download', { timeout: 45_000 }),
      popup.waitForURL(/^blob:/, { timeout: 45_000 }).then(() => null),
    ]);
    if (outcome) {
      expect((await readDownload(outcome)).subarray(0, 4).toString()).toBe('%PDF');
    }
    await expect(page.getByTestId('toast').and(page.locator('[data-tone="error"]'))).toHaveCount(0);
    await popup.close().catch(() => {});
  });

  test('the desk sends the invoice, then voids it after a confirmation', async () => {
    await expand('INV-0001');
    await details('INV-0001').getByRole('button', { name: 'Mark as sent' }).click();
    await expect(row('INV-0001').getByTestId('invoice-status')).toHaveText('Sent');
    await shot(page, 'invoice-sent');

    // Cancelling the confirmation leaves it sent.
    await details('INV-0001').getByRole('button', { name: 'Void', exact: true }).click();
    const confirm = page.getByRole('alertdialog', { name: /void INV-0001/i });
    await expect(confirm).toBeVisible();
    await shot(page, 'invoice-void-confirm');
    await confirm.getByRole('button', { name: 'Cancel' }).click();
    await expect(confirm).toBeHidden();
    await expect(row('INV-0001').getByTestId('invoice-status')).toHaveText('Sent');

    // Confirming voids it.
    await details('INV-0001').getByRole('button', { name: 'Void', exact: true }).click();
    await page.getByRole('alertdialog', { name: /void INV-0001/i }).getByRole('button', { name: /^void/i }).click();
    await expect(row('INV-0001').getByTestId('invoice-status')).toHaveText('Void');
    await shot(page, 'invoice-voided');
  });

  test('the desk sets and then stops recurrence on a sent invoice', async () => {
    await createInvoice({ recurring: true });
    await expect(row('INV-0002')).toBeVisible();
    await expect(row('INV-0002').getByTestId('invoice-amount')).toHaveText('KES 12,000');
    await expand('INV-0002');
    await details('INV-0002').getByRole('button', { name: 'Mark as sent' }).click();
    await expect(row('INV-0002').getByTestId('invoice-status')).toHaveText('Sent');

    // Change the schedule.
    await details('INV-0002').getByRole('button', { name: /recurrence/i }).click();
    let modal = page.getByRole('dialog', { name: 'Invoice recurrence' });
    await modal.getByRole('button', { name: 'Quarterly' }).click();
    await modal.locator('input[type="date"]').fill('2030-01-15');
    await shot(page, 'invoice-recurrence-edit');
    await modal.getByRole('button', { name: 'Save' }).click();
    await expect(modal).toBeHidden();
    await expect(details('INV-0002')).toContainText('Recurring quarterly');
    await expect(details('INV-0002')).toContainText('15 Jan 2030');
    await shot(page, 'invoice-recurrence-set');

    // Stop it.
    await details('INV-0002').getByRole('button', { name: /recurrence/i }).click();
    modal = page.getByRole('dialog', { name: 'Invoice recurrence' });
    await modal.getByRole('button', { name: 'Recurring invoice' }).click();
    await expect(modal).toContainText('Saving will stop');
    await modal.getByRole('button', { name: 'Save' }).click();
    await expect(modal).toBeHidden();
    await expect(details('INV-0002').getByRole('button', { name: /recurrence/i })).toHaveCount(0);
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

  test('the desk downloads a client report as a PDF', async () => {
    await page.getByRole('link', { name: 'Reports', exact: true }).click();
    await page.getByPlaceholder('Search by name or email…').fill('E2E Test');
    await page.getByRole('button', { name: new RegExp(clientName) }).click();
    await shot(page, 'report-form');

    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 45_000 }),
      page.getByRole('button', { name: /download pdf/i }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^lodgr-report-.*\.pdf$/);
    expect((await readDownload(download)).subarray(0, 4).toString()).toBe('%PDF');
    await keep(download, 'report.pdf');
  });

  test('nothing was blocked by the Content-Security-Policy', async () => {
    expect(cspViolations).toEqual([]);
  });
});
