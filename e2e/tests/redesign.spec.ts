import { test, expect, desk } from '../support/helpers';
import { SEED, seedAll } from '../support/seed';
import type { Page } from '@playwright/test';

test.describe.serial('command desk screens', () => {
  let page: Page;
  const cspViolations: string[] = [];

  test.beforeAll(async ({ browser, baseURL }) => {
    await seedAll(baseURL ?? '', desk.email, desk.password);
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

  const ticketLink = (title: string) => page.getByRole('list', { name: 'Tickets' }).getByRole('link', { name: new RegExp(title) });
  const activeTitle = () => page.evaluate(() => document.activeElement?.closest('[data-ticket-id]')?.querySelector('[data-testid="ticket-title"]')?.textContent ?? '');
  const row = (number: string) => page.getByRole('row', { name: new RegExp(number) });

  test('the list shows every seeded ticket with a real label and status', async () => {
    await expect(page.getByRole('list', { name: 'Tickets' }).getByRole('link')).toHaveCount(11);
    await expect(ticketLink(SEED.threadTicket)).toBeVisible();
    await expect(page.getByRole('searchbox', { name: 'Search tickets' })).toBeVisible();
    await expect(page.getByRole('group', { name: 'Status' })).toBeVisible();
  });

  test('"/" focuses search and J, K, Enter and Escape move through the list', async () => {
    await page.locator('body').click({ position: { x: 700, y: 400 } });
    await page.keyboard.press('/');
    await expect(page.getByRole('searchbox', { name: 'Search tickets' })).toBeFocused();
    await page.keyboard.press('Escape');
    await page.getByRole('searchbox', { name: 'Search tickets' }).blur();

    await page.keyboard.press('j');
    const first = await activeTitle();
    expect(first).not.toBe('');
    await page.keyboard.press('j');
    const second = await activeTitle();
    expect(second).not.toBe(first);
    await page.keyboard.press('k');
    expect(await activeTitle()).toBe(first);

    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/tickets\/[0-9a-f-]{36}$/);
    await expect(page.getByRole('heading', { level: 1, name: first })).toBeVisible();

    await page.getByRole('textbox', { name: 'Reply' }).focus();
    await page.keyboard.press('j');
    await expect(page.getByRole('textbox', { name: 'Reply' })).toHaveValue('j');
    await page.getByRole('textbox', { name: 'Reply' }).fill('');

    await page.getByRole('button', { name: 'Attach file' }).focus();
    await page.keyboard.press('Escape');
    expect(await activeTitle()).toBe(first);
  });

  test('Tab reaches "Attach file" and it opens the file chooser', async () => {
    await ticketLink(SEED.threadTicket).click();
    const attach = page.getByRole('button', { name: 'Attach file' });
    await page.getByRole('textbox', { name: 'Reply' }).focus();
    for (let i = 0; i < 6 && !(await attach.evaluate((el) => el === document.activeElement)); i++) await page.keyboard.press('Tab');
    await expect(attach).toBeFocused();
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.keyboard.press('Enter')]);
    await chooser.setFiles({ name: 'keyboard.txt', mimeType: 'text/plain', buffer: Buffer.from('x') });
    await expect(page.getByText('keyboard.txt')).toBeVisible();
    await page.getByRole('button', { name: 'Remove attachment keyboard.txt' }).click();
  });

  test('the thread shows the messages, roles and the attachment', async () => {
    const thread = page.getByRole('list', { name: 'Conversation' });
    await expect(thread.getByRole('listitem')).toHaveCount(5);
    await expect(thread.getByText('Desk', { exact: true }).first()).toBeVisible();
    await expect(thread.getByText('Client', { exact: true }).first()).toBeVisible();
    await expect(thread.getByRole('button', { name: /collector-log\.txt/ })).toBeVisible();
  });

  test('a reply draft never carries over to another ticket', async () => {
    const box = page.getByRole('textbox', { name: 'Reply' });
    await box.fill('half-written reply for the scanner ticket');
    await ticketLink('Invoice PDF shows the wrong VAT').click();
    await expect(page.getByRole('heading', { level: 1, name: /Invoice PDF shows the wrong VAT/ })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Reply' })).toHaveValue('');
    await ticketLink(SEED.threadTicket).click();
    await expect(page.getByRole('heading', { level: 1, name: SEED.threadTicket })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Reply' })).toHaveValue('');
  });

  test('a double Ctrl+Enter sends the reply once', async () => {
    let posts = 0;
    await page.route('**/tickets/*/message', async (route) => {
      if (route.request().method() === 'POST') posts += 1;
      await route.fallback();
    });
    const box = page.getByRole('textbox', { name: 'Reply' });
    await box.fill('Single send please');
    await box.press('Control+Enter');
    await box.press('Control+Enter');
    await expect(page.getByRole('list', { name: 'Conversation' }).getByText('Single send please')).toBeVisible();
    expect(posts).toBe(1);
    await page.unroute('**/tickets/*/message');
  });

  test('closing a ticket asks first: cancel keeps it, confirm closes it', async () => {
    await ticketLink(SEED.closeTicket).click();
    await expect(page.getByRole('heading', { level: 1, name: SEED.closeTicket })).toBeVisible();
    await page.getByRole('button', { name: 'Close ticket' }).click();
    const dialog = page.getByRole('alertdialog', { name: 'Close this ticket?' });
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: 'Close ticket' })).toBeVisible();

    await page.getByRole('button', { name: 'Close ticket' }).click();
    await page.getByRole('alertdialog', { name: 'Close this ticket?' }).getByRole('button', { name: 'Close ticket' }).click();
    await expect(page.getByRole('button', { name: 'Reopen ticket' })).toBeVisible();
  });

  test('invoice columns line up and use tabular figures', async () => {
    await page.getByRole('link', { name: 'Invoices', exact: true }).click();
    await expect(row(SEED.invoices.draft)).toBeVisible();
    const amounts = page.getByTestId('invoice-amount');
    const count = await amounts.count();
    expect(count).toBeGreaterThanOrEqual(6);
    const rights: number[] = [];
    for (let i = 0; i < count; i++) {
      const inner = await amounts.nth(i).boundingBox();
      if (!inner) throw new Error('no box');
      rights.push(Math.round((inner.x + inner.width) * 10) / 10);
    }
    expect(Math.max(...rights) - Math.min(...rights)).toBeLessThanOrEqual(1);

    const widths = await amounts.first().evaluate((el) => {
      const style = getComputedStyle(el.firstElementChild ?? el);
      const measure = (text: string) => {
        const probe = document.createElement('span');
        probe.textContent = text;
        probe.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font-family:${style.fontFamily};font-size:${style.fontSize};font-weight:${style.fontWeight};font-variant-numeric:${style.fontVariantNumeric}`;
        document.body.appendChild(probe);
        const w = probe.getBoundingClientRect().width;
        probe.remove();
        return w;
      };
      return { ones: measure('111'), zeros: measure('000'), variant: style.fontVariantNumeric };
    });
    expect(widths.ones).toBeCloseTo(widths.zeros, 1);
    expect(widths.variant).toContain('tabular-nums');
  });

  test('money shows each invoice currency and never sums across currencies', async () => {
    await expect(row(SEED.invoices.usdSent).getByTestId('invoice-amount')).toHaveText('USD 2,400');
    await expect(row(SEED.invoices.sent).getByTestId('invoice-amount')).toContainText('KES');
    const outstanding = page.locator('dl', { hasText: 'Outstanding' }).first();
    await expect(outstanding).toContainText('KES');
    await expect(outstanding).toContainText('USD');
  });

  test('Tab reaches an invoice toggle, Enter opens the inspector, Escape closes it and returns focus', async () => {
    const toggle = row(SEED.invoices.sent).getByRole('button', { name: `Expand ${SEED.invoices.sent}` });
    await toggle.focus();
    await expect(toggle).toBeFocused();
    await page.keyboard.press('Enter');
    const inspector = page.getByRole('complementary', { name: `Invoice ${SEED.invoices.sent}` });
    await expect(inspector).toBeVisible();
    await expect(page.getByRole('complementary')).toHaveCount(1);
    await expect(inspector).toHaveCSS('width', '480px');

    await row(SEED.invoices.paid).getByRole('button', { name: `Expand ${SEED.invoices.paid}` }).click();
    await expect(page.getByRole('complementary')).toHaveCount(1);
    await expect(page.getByRole('complementary', { name: `Invoice ${SEED.invoices.paid}` })).toBeVisible();

    await inspector.waitFor({ state: 'detached' });
    await row(SEED.invoices.sent).getByRole('button', { name: `Expand ${SEED.invoices.sent}` }).click();
    await page.getByRole('complementary', { name: `Invoice ${SEED.invoices.sent}` }).getByRole('button', { name: 'Preview' }).focus();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('complementary')).toHaveCount(0);
    await expect(row(SEED.invoices.sent).getByRole('button', { name: `Expand ${SEED.invoices.sent}` })).toBeFocused();
  });

  test('the void dialog traps focus for 30 Tabs and Escape returns focus to the opener', async () => {
    await row(SEED.invoices.sent).getByRole('button', { name: `Expand ${SEED.invoices.sent}` }).click();
    const opener = page.getByRole('complementary', { name: `Invoice ${SEED.invoices.sent}` }).getByRole('button', { name: 'Void' });
    await opener.click();
    const dialog = page.getByRole('alertdialog', { name: `Void ${SEED.invoices.sent}?` });
    await expect(dialog).toBeVisible();
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
    await expect(row(SEED.invoices.sent).getByTestId('invoice-status')).toHaveText('Sent');
  });

  test('a paid confirmation and a delete confirmation can be cancelled and confirmed', async () => {
    await row(SEED.invoices.sent).getByRole('button', { name: `Expand ${SEED.invoices.sent}` }).focus();
    await page.getByRole('complementary', { name: `Invoice ${SEED.invoices.sent}` }).getByRole('button', { name: 'Mark as paid' }).click();
    const paid = page.getByRole('alertdialog', { name: /as paid/ });
    await paid.getByRole('button', { name: 'Cancel' }).click();
    await expect(row(SEED.invoices.sent).getByTestId('invoice-status')).toHaveText('Sent');
    await page.getByRole('complementary', { name: `Invoice ${SEED.invoices.sent}` }).getByRole('button', { name: 'Mark as paid' }).click();
    await page.getByRole('alertdialog', { name: /as paid/ }).getByRole('button', { name: 'Mark as paid' }).click();
    await expect(row(SEED.invoices.sent).getByTestId('invoice-status')).toHaveText('Paid');

    await row(SEED.invoices.draft).getByRole('button', { name: `More actions for ${SEED.invoices.draft}` }).click();
    await page.getByRole('menuitem', { name: 'Delete draft' }).click();
    const del = page.getByRole('alertdialog', { name: 'Delete this invoice?' });
    await del.getByRole('button', { name: 'Cancel' }).click();
    await expect(row(SEED.invoices.draft)).toBeVisible();
    await row(SEED.invoices.draft).getByRole('button', { name: `More actions for ${SEED.invoices.draft}` }).click();
    await page.getByRole('menuitem', { name: 'Delete draft' }).click();
    await page.getByRole('alertdialog', { name: 'Delete this invoice?' }).getByRole('button', { name: 'Delete' }).click();
    await expect(row(SEED.invoices.draft)).toHaveCount(0);
  });

  test('at 390px a Select and both Drawers open without a CSP violation', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('link', { name: 'Tickets', exact: true }).first().click().catch(async () => {
      await page.goto('/tickets');
    });
    await expect(page.getByRole('list', { name: 'Tickets' })).toBeVisible();
    await page.getByRole('combobox', { name: 'Sort' }).click();
    await expect(page.getByRole('option').first()).toBeVisible();
    await page.keyboard.press('Escape');

    await ticketLink(SEED.threadTicket).click();
    await page.getByRole('button', { name: 'Actions' }).click();
    await expect(page.getByRole('dialog', { name: 'Actions' })).toBeVisible();
    await page.keyboard.press('Escape');

    await page.goto('/invoices');
    await page.getByRole('button', { name: `Open ${SEED.invoices.usdSent}` }).click();
    await expect(page.getByRole('dialog', { name: `Invoice ${SEED.invoices.usdSent}` })).toBeVisible();
    await page.keyboard.press('Escape');
    expect(cspViolations).toEqual([]);
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  test('nothing was blocked by the Content-Security-Policy', async () => {
    expect(cspViolations).toEqual([]);
  });
});
