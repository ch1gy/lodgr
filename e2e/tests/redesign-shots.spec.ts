import { test, expect, desk } from '../support/helpers';
import { SEED, seedAll } from '../support/seed';
import type { Browser, Page } from '@playwright/test';
import path from 'node:path';

const OUT = process.env.SHOT_DIR ?? '/home/claude/plan/redesign/shots/command-desk';
const SIZES = [
  { name: '1440', width: 1440, height: 900 },
  { name: '390', width: 390, height: 844 },
] as const;
const THEMES = ['light', 'dark'] as const;

async function signedIn(browser: Browser, baseURL: string | undefined, size: { width: number; height: number }, beforeLogin?: (page: Page) => Promise<void>) {
  const context = await browser.newContext({ baseURL, viewport: size, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await beforeLogin?.(page);
  await page.goto('/login');
  await page.getByPlaceholder('desk@local').fill(desk.email);
  await page.locator('input[type="password"]').fill(desk.password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/tickets$/);
  return { context, page };
}

async function setTheme(page: Page, theme: string) {
  await page.evaluate((t) => localStorage.setItem('lodgr.theme', t), theme);
  await page.goto('/invoices');
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
}

async function goTickets(page: Page, narrow: boolean) {
  if (narrow) await page.getByRole('navigation').getByRole('link', { name: 'Tickets', exact: true }).last().click();
  else await page.getByRole('link', { name: 'Tickets', exact: true }).click();
  await expect(page.getByRole('list', { name: 'Tickets' })).toBeVisible();
}

test.describe('command desk screenshots', () => {
  test.beforeAll(async ({ baseURL }) => {
    await seedAll(baseURL ?? '', desk.email, desk.password);
  });

  for (const size of SIZES) {
    for (const theme of THEMES) {
      test(`screens at ${size.name} in ${theme}`, async ({ browser, baseURL }) => {
        const { context, page } = await signedIn(browser, baseURL, size);
        const narrow = size.width < 768;
        const snap = async (screen: string) => {
          await page.waitForTimeout(700);
          await page.screenshot({ path: path.join(OUT, `${screen}-${size.name}-${theme}.png`) });
        };
        await setTheme(page, theme);

        await goTickets(page, narrow);
        await expect(page.getByRole('link', { name: new RegExp(SEED.threadTicket) })).toBeVisible();
        await snap('tickets');

        await page.getByRole('link', { name: new RegExp(SEED.threadTicket) }).click();
        await expect(page.getByRole('heading', { level: 1, name: SEED.threadTicket })).toBeVisible();
        await expect(page.getByRole('list', { name: 'Conversation' }).getByRole('listitem')).toHaveCount(5);
        await snap('ticket-detail');

        await page.getByRole('link', { name: 'Invoices', exact: true }).last().click();
        await expect(page.getByTestId('invoice-amount').first().or(page.getByRole('button', { name: /^Open / }).first())).toBeVisible();
        if (!narrow) {
          await page.getByRole('button', { name: `Expand ${SEED.invoices.overdue}` }).click();
          await expect(page.getByRole('complementary', { name: `Invoice ${SEED.invoices.overdue}` })).toBeVisible();
        }
        await snap('invoices');
        await context.close();
      });
    }
  }

  test('ticket list empty state', async ({ browser, baseURL }) => {
    const { context, page } = await signedIn(browser, baseURL, SIZES[0], async (p) => {
      await p.route(
        (url) => url.pathname === '/tickets' && url.search.includes('page='),
        (route) => route.fulfill({ json: { tickets: [], total: 0, page: 1, limit: 50 } }),
      );
    });
    await expect(page.getByText('Nothing in the queue.')).toBeVisible();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT, 'tickets-empty-1440-light.png') });
    await context.close();
  });

  test('invoice error state', async ({ browser, baseURL }) => {
    const { context, page } = await signedIn(browser, baseURL, SIZES[0]);
    await page.route('**/admin/invoices', (route) => route.fulfill({ status: 500, json: { error: 'internal server error' } }));
    await page.getByRole('link', { name: 'Invoices', exact: true }).click();
    await expect(page.getByText("Couldn't load invoices.")).toBeVisible();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(OUT, 'invoices-error-1440-light.png') });
    await context.close();
  });
});
