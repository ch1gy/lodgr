import { test, expect, desk } from '../support/helpers';
import { seedLedger, type Seed } from '../support/seed';
import type { Page } from '@playwright/test';

const PRINTER = 'Printer offline on the third floor';

test.describe.serial('redesign: keyboard, confirmations and layout', () => {
  let page: Page;
  let seed: Seed;
  const cspViolations: string[] = [];

  const ticketLink = (title: string) =>
    page.getByRole('list', { name: 'Tickets' }).getByRole('link').filter({ hasText: title });
  const invoiceRow = (number: string) => page.getByRole('row', { name: new RegExp(number) });

  test.beforeAll(async ({ browser, baseURL }) => {
    seed = await seedLedger(process.env.E2E_BASE_URL ?? '', desk.email, desk.password);
    const context = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } });
    context.on('console', (message) => {
      if (/Content Security Policy/i.test(message.text())) cspViolations.push(message.text());
    });
    page = await context.newPage();
    await page.goto('/login');
    await page.getByPlaceholder('desk@local').fill(desk.email);
    await page.locator('input[type="password"]').fill(desk.password);
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page).toHaveURL(/\/tickets$/);
  });

  test.afterAll(async () => {
    await page.context().close();
  });

  test('pressing / outside a field focuses the ticket search', async () => {
    await expect(ticketLink(PRINTER)).toBeVisible();
    await page.locator('body').click({ position: { x: 5, y: 400 } });
    await page.keyboard.press('/');
    await expect(page.getByRole('searchbox', { name: 'Search tickets' })).toBeFocused();
    await page.keyboard.type('printer');
    await expect(ticketLink('VPN drops')).toHaveCount(0);
    await page.getByRole('searchbox', { name: 'Search tickets' }).fill('');
  });

  test('Ctrl+K opens the palette and Enter jumps to the ticket', async () => {
    await page.locator('body').click({ position: { x: 5, y: 400 } });
    await page.keyboard.press('Control+k');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await page.keyboard.type('Printer');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`/tickets/${seed.threadTicketId}$`));
    await expect(page.getByRole('heading', { level: 1, name: PRINTER })).toBeVisible();
  });

  test('Tab reaches Attach file and Enter opens the file chooser', async () => {
    const reply = page.getByPlaceholder('Write a reply…');
    await reply.focus();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Attach file' })).toBeFocused();
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.keyboard.press('Enter')]);
    expect(chooser.isMultiple()).toBe(false);
  });

  test('Ctrl+Enter twice sends one message', async () => {
    const requests: string[] = [];
    page.on('request', (r) => {
      if (r.method() === 'POST' && /\/tickets\/[^/]+\/message$/.test(r.url())) requests.push(r.url());
    });
    const before = await page.getByRole('list', { name: 'Messages' }).getByRole('listitem').count();
    const reply = page.getByPlaceholder('Write a reply…');
    await reply.fill('Replacement fuser arrives at nine tomorrow.');
    await reply.press('Control+Enter');
    await reply.press('Control+Enter');
    await expect(page.getByRole('list', { name: 'Messages' }).getByRole('listitem')).toHaveCount(before + 1);
    expect(requests).toHaveLength(1);
    expect(await reply.inputValue()).toBe('');
  });

  test('a draft never follows you to another ticket', async () => {
    await page.getByPlaceholder('Write a reply…').fill('half-written reply');
    await page.getByRole('complementary', { name: 'Queue' }).getByRole('link', { name: /VPN drops/ }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'VPN drops every hour' })).toBeVisible();
    await expect(page.getByPlaceholder('Write a reply…')).toHaveValue('');
    await expect(page.getByRole('button', { name: 'Send reply' })).toBeDisabled();
  });

  test('rail collapse persists across a reload', async () => {
    await page.getByRole('button', { name: 'Collapse queue' }).click();
    expect(await page.evaluate(() => localStorage.getItem('lodgr.detail.queueCollapsed'))).toBe('1');
    await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('button', { name: /tickets/i }).click();
    await ticketLink('VPN drops').click();
    await expect(page.getByRole('button', { name: 'Expand queue' })).toBeVisible();
    await page.getByRole('button', { name: 'Working' }).click();
    expect(await page.evaluate(() => localStorage.getItem('lodgr.detail.queueCollapsed'))).toBe('0');
  });

  test('Close ticket asks first: cancel keeps it, confirm closes it', async () => {
    await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('button', { name: /tickets/i }).click();
    await ticketLink('New starter laptop setup').click();
    await expect(page.getByRole('heading', { level: 1, name: 'New starter laptop setup' })).toBeVisible();
    await page.getByRole('button', { name: 'Close ticket' }).click();
    const dialog = page.getByRole('alertdialog', { name: 'Close this ticket?' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: 'Reopen ticket' })).toBeDisabled();
    await page.getByRole('button', { name: 'Close ticket' }).click();
    await page.getByRole('alertdialog', { name: 'Close this ticket?' }).getByRole('button', { name: 'Close ticket' }).click();
    await expect(page.getByRole('button', { name: 'Reopen ticket' })).toBeEnabled();
  });

  test('Magic link asks first: cancel does nothing, confirm opens the link dialog', async () => {
    await page.getByRole('button', { name: 'Magic link for client' }).click();
    const dialog = page.getByRole('alertdialog', { name: /access link/i });
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'Magic link for client' }).click();
    await page.getByRole('alertdialog', { name: /access link/i }).getByRole('button', { name: 'Generate link' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('bulk Close asks first: cancel keeps the tickets, confirm closes them', async () => {
    await page.getByRole('link', { name: 'Tickets', exact: true }).click();
    const first = ticketLink('Kilima depot badge readers');
    await first.hover();
    await page.getByRole('checkbox', { name: /Select ticket/ }).first().check();
    await page.getByRole('checkbox', { name: /Select ticket/ }).nth(1).check();
    const bar = page.getByRole('toolbar', { name: 'Bulk triage' });
    await expect(bar).toBeVisible();
    await bar.getByRole('button', { name: /^Close 2 tickets/ }).click();
    const dialog = page.getByRole('alertdialog', { name: 'Close 2 tickets?' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(bar).toBeVisible();
    await bar.getByRole('button', { name: /^Close 2 tickets/ }).click();
    await page.getByRole('alertdialog', { name: 'Close 2 tickets?' }).getByRole('button', { name: 'Close tickets' }).click();
    await expect(bar).toBeHidden();
  });

  test('Tab reaches an invoice toggle and Enter expands it', async () => {
    await page.getByRole('link', { name: 'Invoices', exact: true }).click();
    await expect(invoiceRow('INV-0001')).toBeVisible();
    const toggle = invoiceRow('INV-0003').getByRole('button', { name: 'Details for INV-0003' });
    for (let i = 0; i < 80; i += 1) {
      if (await toggle.evaluate((el) => el === document.activeElement)) break;
      await page.keyboard.press('Tab');
    }
    await expect(toggle).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('region', { name: 'Invoice INV-0003' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Invoice INV-0003' })).toContainText('VAT 16%');
  });

  test('every row starts within 1px of its column header', async () => {
    const result = await page.evaluate(() => {
      const table = document.querySelector('table');
      if (!table) throw new Error('no table');
      const heads = Array.from(table.querySelectorAll(':scope > thead th')).map((th) => th.getBoundingClientRect().left);
      const rows = Array.from(table.querySelectorAll(':scope > tbody > tr')).filter((tr) => tr.querySelectorAll(':scope > td').length > 2);
      const offsets: number[] = [];
      for (const tr of rows) {
        const cells = Array.from(tr.querySelectorAll(':scope > td'));
        for (const index of [2, 3, 4, 5]) offsets.push(Math.abs(cells[index].getBoundingClientRect().left - heads[index]));
      }
      return { count: offsets.length, worst: Math.max(...offsets) };
    });
    expect(result.count).toBeGreaterThanOrEqual(24);
    expect(result.worst).toBeLessThanOrEqual(1);
  });

  test('digits are tabular: 111 and 000 are the same width in amount cells', async () => {
    const widths = await page.evaluate(() => {
      const cells = Array.from(document.querySelectorAll('[data-testid="invoice-amount"]')).slice(0, 2);
      return cells.map((cell, index) => {
        const target = cell.lastElementChild as HTMLElement;
        target.textContent = index === 0 ? '111' : '000';
        return target.getBoundingClientRect().width;
      });
    });
    expect(widths).toHaveLength(2);
    expect(Math.abs(widths[0] - widths[1])).toBeLessThan(0.01);
  });

  test('Delete draft asks first: cancel keeps it, confirm removes it', async () => {
    await page.reload();
    await invoiceRow('INV-0001').getByRole('button', { name: 'More actions for INV-0001' }).click();
    await page.getByRole('menuitem', { name: 'Delete draft' }).click();
    const dialog = page.getByRole('alertdialog', { name: 'Delete INV-0001?' });
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(invoiceRow('INV-0001')).toBeVisible();
    await invoiceRow('INV-0001').getByRole('button', { name: 'More actions for INV-0001' }).click();
    await page.getByRole('menuitem', { name: 'Delete draft' }).click();
    await page.getByRole('alertdialog', { name: 'Delete INV-0001?' }).getByRole('button', { name: 'Delete draft' }).click();
    await expect(invoiceRow('INV-0001')).toHaveCount(0);
  });

  test('Mark as paid asks first: cancel keeps it sent, confirm marks it paid', async () => {
    await invoiceRow('INV-0002').getByRole('button', { name: 'Details for INV-0002' }).click();
    const region = page.getByRole('region', { name: 'Invoice INV-0002' });
    await region.getByRole('button', { name: 'Mark as paid' }).click();
    const dialog = page.getByRole('alertdialog', { name: 'Mark INV-0002 as paid?' });
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(invoiceRow('INV-0002').getByTestId('invoice-status')).toHaveText('Sent');
    await region.getByRole('button', { name: 'Mark as paid' }).click();
    await page.getByRole('alertdialog', { name: 'Mark INV-0002 as paid?' }).getByRole('button', { name: 'Mark as paid' }).click();
    await expect(invoiceRow('INV-0002').getByTestId('invoice-status')).toHaveText('Paid');
  });

  test('the Void dialog holds focus for 30 Tabs and Escape returns it to the opener', async () => {
    const opener = invoiceRow('INV-0007').getByRole('button', { name: 'More actions for INV-0007' });
    await opener.click();
    await page.getByRole('menuitem', { name: 'Void' }).click();
    const dialog = page.getByRole('alertdialog', { name: 'Void INV-0007?' });
    await expect(dialog).toBeVisible();
    for (let i = 0; i < 30; i += 1) {
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
    await expect(invoiceRow('INV-0007').getByTestId('invoice-status')).toHaveText('Sent');
  });

  test('at 390px a Drawer and a Select open without a CSP violation', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('link', { name: /lodgr, home/i }).click();
    await expect(page.getByRole('list', { name: 'Tickets' })).toBeVisible();
    await page.getByRole('combobox', { name: 'Sort' }).click();
    await expect(page.getByRole('option', { name: 'Time left' })).toBeVisible();
    await page.getByRole('option', { name: 'Time left' }).click();
    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.goto('/invoices');
    await page.getByRole('list', { name: 'Invoices' }).getByRole('button').first().click();
    await expect(page.getByRole('dialog', { name: /^Invoice INV-/ })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  test('nothing was blocked by the Content-Security-Policy', async () => {
    expect(cspViolations).toEqual([]);
  });
});
