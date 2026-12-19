import { test, expect, desk } from '../support/helpers';
import { seed, type Seeded } from '../support/seed';
import type { Locator, Page } from '@playwright/test';

test.describe.serial('Front Office requirements', () => {
  let page: Page;
  let data: Seeded;
  const cspViolations: string[] = [];

  const main = () => page.getByRole('navigation', { name: 'Main' });
  const ticketLink = (title: string) => page.getByRole('list', { name: 'Tickets' }).getByRole('link', { name: new RegExp(title) });
  const invoiceRow = (index: number) => page.getByRole('row').filter({ has: page.getByTestId('invoice-amount') }).nth(index);

  async function gotoTickets(): Promise<void> {
    await main().getByRole('link', { name: 'Tickets' }).click();
    await expect(page.getByRole('heading', { name: 'The desk' })).toBeVisible();
  }

  async function openTicket(title: string): Promise<void> {
    await gotoTickets();
    await ticketLink(title).click();
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
  }

  async function gotoInvoices(): Promise<void> {
    await main().getByRole('link', { name: 'Invoices' }).click();
    await expect(page.getByRole('heading', { name: 'Invoices' })).toBeVisible();
    await expect(page.getByTestId('invoice-amount').first()).toBeVisible();
  }

  async function invoiceOpen(number: string): Promise<Locator> {
    const toggle = page.getByRole('button', { name: `Invoice ${number}` });
    if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
    const region = page.getByRole('region', { name: `Invoice ${number}` });
    await expect(region).toBeVisible();
    return region;
  }

  async function numberOf(index: number): Promise<string> {
    const text = (await invoiceRow(index).getByRole('button').first().getAttribute('aria-label')) ?? '';
    return text.replace('Invoice ', '');
  }

  async function numberForAmount(currency: string, status: string): Promise<string> {
    const rows = page.getByRole('row').filter({ has: page.getByTestId('invoice-amount') });
    const count = await rows.count();
    for (let i = 0; i < count; i += 1) {
      const row = rows.nth(i);
      const amount = await row.getByTestId('invoice-amount').innerText();
      const state = await row.getByTestId('invoice-status').innerText();
      if (amount.startsWith(currency) && state.trim() === status) return numberOf(i);
    }
    throw new Error(`no ${status} ${currency} invoice`);
  }

  test.beforeAll(async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } });
    context.on('console', (message) => {
      if (/Content Security Policy/i.test(message.text())) cspViolations.push(message.text());
    });
    await context.addInitScript(() => {
      document.addEventListener('securitypolicyviolation', (e) => {
        console.error(`Content Security Policy violation: ${e.violatedDirective} ${e.blockedURI}`);
      });
    });
    page = await context.newPage();
    data = await seed('Redesign');
    await page.goto('/login');
    await page.getByPlaceholder('desk@local').fill(desk.email);
    await page.locator('input[type="password"]').fill(desk.password);
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByRole('heading', { name: 'The desk' })).toBeVisible();
  });

  test.afterAll(async () => {
    await page.context().close();
  });

  test('pressing / outside a field focuses the ticket search', async () => {
    await expect(page.getByRole('list', { name: 'Tickets' })).toBeVisible();
    await page.locator('h1').click();
    await page.keyboard.press('/');
    await expect(page.getByRole('searchbox', { name: 'Search tickets' })).toBeFocused();
    await page.keyboard.type('/x');
    await expect(page.getByRole('searchbox', { name: 'Search tickets' })).toHaveValue('/x');
    await page.getByRole('searchbox', { name: 'Search tickets' }).fill('');
  });

  test('Attach file is reachable by keyboard and opens the file chooser', async () => {
    await openTicket('Checkout page returns 500');
    await page.getByRole('textbox', { name: 'Reply text' }).focus();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Attach file' })).toBeFocused();
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.keyboard.press('Enter')]);
    expect(chooser.isMultiple()).toBe(false);
  });

  test('a reply draft does not carry over to another ticket', async () => {
    await openTicket('Update DNS records for mail');
    const box = page.getByRole('textbox', { name: 'Reply text' });
    await box.fill('Draft that must stay on this ticket only');
    await expect(page.getByRole('button', { name: 'Send reply' })).toBeEnabled();
    await page.getByRole('button', { name: 'Next ticket' }).click();
    await expect(page.getByRole('heading', { level: 1 }).first()).not.toHaveText('Update DNS records for mail');
    await expect(page.getByRole('textbox', { name: 'Reply text' })).toHaveValue('');
    await expect(page.getByRole('button', { name: 'Send reply' })).toBeDisabled();
    await page.getByRole('button', { name: 'Previous ticket' }).click();
    await expect(page.getByRole('heading', { name: 'Update DNS records for mail' })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Reply text' })).toHaveValue('');
  });

  test('Ctrl+Enter pressed twice sends one message', async () => {
    await openTicket('Update DNS records for mail');
    const text = 'Sent with the keyboard shortcut';
    await page.getByRole('textbox', { name: 'Reply text' }).fill(text);
    await page.keyboard.press('Control+Enter');
    await page.keyboard.press('Control+Enter');
    await expect(page.getByText(text)).toHaveCount(1);
    await page.waitForTimeout(1500);
    await expect(page.getByText(text)).toHaveCount(1);
    await expect(page.getByRole('textbox', { name: 'Reply text' })).toHaveValue('');
  });

  test('internal notes are saved from the note tab and labelled', async () => {
    await page.getByRole('tab', { name: 'Internal note' }).click();
    await expect(page.getByText('Clients never see internal notes.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Attach file' })).toHaveCount(0);
    await page.getByRole('textbox', { name: 'Internal note text' }).fill('Check the DNS TTL first');
    await page.getByRole('button', { name: 'Save note' }).click();
    await expect(page.getByRole('list', { name: 'Conversation' }).getByText('Check the DNS TTL first')).toBeVisible();
    await expect(page.getByText('Internal note', { exact: true }).first()).toBeVisible();
  });

  test('Close ticket asks first: cancel keeps it, confirm closes it', async () => {
    await openTicket('Quarterly backup review');
    await page.getByRole('button', { name: 'Close ticket' }).click();
    const dialog = page.getByRole('alertdialog', { name: 'Close this ticket?' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('article').getByText('Acknowledged')).toBeVisible();
    await page.getByRole('button', { name: 'Close ticket' }).click();
    await page.getByRole('alertdialog', { name: 'Close this ticket?' }).getByRole('button', { name: 'Close ticket' }).click();
    await expect(page.getByRole('article').getByText('Closed', { exact: true })).toBeVisible();
    await expect(page.getByText('Replying will reopen this ticket.')).toBeVisible();
  });

  test('the magic link asks first: cancel makes nothing, confirm shows the link', async () => {
    await page.getByRole('button', { name: 'Magic link for client' }).click();
    const dialog = page.getByRole('alertdialog', { name: /Generate access link/ });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'Magic link for client' }).click();
    await page.getByRole('alertdialog', { name: /Generate access link/ }).getByRole('button', { name: 'Generate link' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('bulk Close tickets asks first: cancel keeps the selection, confirm closes', async () => {
    await gotoTickets();
    await page.getByRole('button', { name: 'Select' }).click();
    await page.getByRole('checkbox', { name: /Select Monthly maintenance window/ }).click();
    await expect(page.getByText('1 selected')).toBeVisible();
    await page.getByRole('toolbar', { name: 'Bulk triage' }).getByRole('button', { name: 'Close tickets' }).click();
    const dialog = page.getByRole('alertdialog', { name: 'Close 1 ticket?' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText('1 selected')).toBeVisible();
    await expect(ticketLink('Monthly maintenance window')).not.toContainText('Closed');
    await page.getByRole('toolbar', { name: 'Bulk triage' }).getByRole('button', { name: 'Close tickets' }).click();
    await page.getByRole('alertdialog', { name: 'Close 1 ticket?' }).getByRole('button', { name: 'Close tickets' }).click();
    await expect(ticketLink('Monthly maintenance window')).toContainText('Closed');
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByRole('toolbar', { name: 'Bulk triage' })).toHaveCount(0);
  });

  test('invoice rows are reachable by keyboard and Enter opens the invoice', async () => {
    await gotoInvoices();
    await page.locator('h1').click();
    let focused = '';
    for (let i = 0; i < 40 && !focused.startsWith('Invoice INV-'); i += 1) {
      await page.keyboard.press('Tab');
      focused = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '');
    }
    expect(focused).toMatch(/^Invoice INV-/);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('region', { name: focused })).toBeVisible();
    await expect(page.getByRole('button', { name: focused })).toHaveAttribute('aria-expanded', 'true');
  });

  test('Issued, Due, Status and Amount line up with their headers within 1px', async () => {
    const headers = page.getByRole('columnheader');
    const names = ['Issued', 'Due', 'Status', 'Amount'];
    const rows = page.getByRole('row').filter({ has: page.getByTestId('invoice-amount') });
    const count = await rows.count();
    expect(count).toBeGreaterThanOrEqual(6);
    for (const name of names) {
      const header = headers.filter({ hasText: name }).first();
      const headerBox = await header.boundingBox();
      expect(headerBox).not.toBeNull();
      const index = await header.evaluate((el) => Array.from(el.parentElement?.children ?? []).indexOf(el));
      for (let i = 0; i < count; i += 1) {
        const cellBox = await rows.nth(i).locator('td').nth(index).boundingBox();
        expect(Math.abs((cellBox?.x ?? -99) - (headerBox?.x ?? 0))).toBeLessThanOrEqual(1);
      }
    }
    const amountHeader = headers.filter({ hasText: 'Amount' }).first();
    const headerRight = await amountHeader.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return range.getBoundingClientRect().right;
    });
    for (let i = 0; i < count; i += 1) {
      const right = await rows.nth(i).getByTestId('invoice-amount').evaluate((el) => el.getBoundingClientRect().right);
      expect(Math.abs(right - headerRight)).toBeLessThanOrEqual(1);
    }
  });

  test('amounts use tabular figures: 111 and 000 are equally wide', async () => {
    const widths = await page.evaluate(() => {
      const cells = Array.from(document.querySelectorAll('[data-testid="invoice-amount"]')).slice(0, 2);
      return cells.map((cell, i) => {
        const spans = cell.querySelectorAll('span');
        const figure = spans[spans.length - 1];
        figure.textContent = i === 0 ? '111' : '000';
        return { width: figure.getBoundingClientRect().width, numeric: getComputedStyle(figure).fontVariantNumeric };
      });
    });
    expect(widths).toHaveLength(2);
    expect(widths[0].numeric).toContain('tabular-nums');
    expect(widths[0].width).toBeGreaterThan(0);
    expect(Math.abs(widths[0].width - widths[1].width)).toBeLessThan(0.01);
  });

  test('statement totals are grouped by currency, never summed across them', async () => {
    await page.reload();
    const statement = page.getByLabel('Statement');
    await expect(statement).toContainText('KES');
    await expect(statement).toContainText('USD');
    const paid = statement.locator('div', { has: page.getByText('Paid to date', { exact: true }) }).first();
    await expect(paid).toContainText('USD 1,200');
  });

  test('Mark as paid asks first: cancel keeps it sent, confirm marks it paid', async () => {
    const number = await numberForAmount('USD', 'Sent');
    const region = await invoiceOpen(number);
    await region.getByRole('button', { name: 'Mark as paid' }).click();
    const dialog = page.getByRole('alertdialog', { name: `Mark ${number} as paid?` });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('row', { name: new RegExp(number) }).first().getByTestId('invoice-status')).toHaveText('Sent');
    await region.getByRole('button', { name: 'Mark as paid' }).click();
    await page.getByRole('alertdialog', { name: `Mark ${number} as paid?` }).getByRole('button', { name: 'Mark as paid' }).click();
    await expect(page.getByRole('row', { name: new RegExp(number) }).first().getByTestId('invoice-status')).toHaveText('Paid');
  });

  test('Void asks first, keeps focus inside the dialog and returns it on Escape', async () => {
    const number = await numberForAmount('KES', 'Sent');
    const region = await invoiceOpen(number);
    const opener = region.getByRole('button', { name: 'Void', exact: true });
    await opener.focus();
    await opener.press('Enter');
    const dialog = page.getByRole('alertdialog', { name: `Void ${number}?` });
    await expect(dialog).toBeVisible();
    for (let i = 0; i < 30; i += 1) {
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
    await expect(page.getByRole('row', { name: new RegExp(number) }).first().getByTestId('invoice-status')).toHaveText('Sent');
    await opener.click();
    await page.getByRole('alertdialog', { name: `Void ${number}?` }).getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('row', { name: new RegExp(number) }).first().getByTestId('invoice-status')).toHaveText('Sent');
    await opener.click();
    await page.getByRole('alertdialog', { name: `Void ${number}?` }).getByRole('button', { name: 'Void invoice' }).click();
    await expect(page.getByRole('row', { name: new RegExp(number) }).first().getByTestId('invoice-status')).toHaveText('Void');
  });

  test('Delete draft asks first: cancel keeps it, confirm removes it', async () => {
    const number = await numberForAmount('KES', 'Draft');
    const region = await invoiceOpen(number);
    await region.getByRole('button', { name: 'Delete draft' }).click();
    const dialog = page.getByRole('alertdialog', { name: `Delete draft ${number}?` });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: `Invoice ${number}` })).toBeVisible();
    await region.getByRole('button', { name: 'Delete draft' }).click();
    await page.getByRole('alertdialog', { name: `Delete draft ${number}?` }).getByRole('button', { name: 'Delete draft' }).click();
    await expect(page.getByRole('button', { name: `Invoice ${number}` })).toHaveCount(0);
  });

  test('at 390px a Drawer and a Select open with no CSP violation', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    const rows = page.getByRole('list', { name: 'Invoices' }).getByRole('button');
    await expect(rows.first()).toBeVisible();
    await rows.first().click();
    const drawer = page.getByRole('dialog');
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole('region')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Tickets' }).click();
    await expect(page.getByRole('list', { name: 'Tickets' })).toBeVisible();
    await page.getByRole('combobox', { name: 'Sort' }).click();
    await expect(page.getByRole('option', { name: 'Priority' })).toBeVisible();
    await page.getByRole('option', { name: 'Priority' }).click();
    await expect(page.getByRole('combobox', { name: 'Sort' })).toContainText('Priority');

    await ticketLink('Checkout page returns 500').click();
    await page.getByRole('button', { name: 'Queue' }).click();
    await expect(page.getByRole('dialog', { name: 'Queue' })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 1440, height: 900 });
    expect(cspViolations).toEqual([]);
  });
});
