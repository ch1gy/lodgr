import { test, expect, desk } from '../support/helpers';
import { seedLedger, SLA_OFFSETS_MS, type Seed } from '../support/seed';
import type { Browser, BrowserContext, Page, Route } from '@playwright/test';

const OUT = process.env.SHOTS_DIR ?? '/home/claude/plan/redesign/shots/ledger';
const WIDE = { width: 1440, height: 900 };
const NARROW = { width: 390, height: 844 };
const PRINTER = 'Printer offline on the third floor';

type Theme = 'light' | 'dark';
type Json = Record<string, unknown>;

function withSla(item: Json): Json {
  const offset = SLA_OFFSETS_MS[String(item.title)];
  return offset === undefined ? item : { ...item, due_date: new Date(Date.now() + offset).toISOString() };
}

async function rewriteTickets(route: Route, transform?: (tickets: Json[]) => Json[]) {
  const response = await route.fetch();
  const body = (await response.json()) as Json;
  if (Array.isArray(body.tickets)) {
    const list = (body.tickets as Json[]).map(withSla);
    await route.fulfill({ response, json: { ...body, tickets: transform ? transform(list) : list } });
  } else {
    await route.fulfill({ response, json: withSla(body) });
  }
}

const isApi = (route: Route) => ['fetch', 'xhr'].includes(route.request().resourceType());

async function open(browser: Browser, baseURL: string | undefined, viewport: typeof WIDE, theme: Theme): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ baseURL, viewport, reducedMotion: 'reduce' });
  await context.addInitScript((value) => localStorage.setItem('lodgr.theme', value), theme);
  const page = await context.newPage();
  await page.route(/\/tickets(\/[0-9a-f-]{36})?(\?.*)?$/, (route) => (isApi(route) ? rewriteTickets(route) : route.fallback()));
  return { context, page };
}

async function signIn(page: Page, email = desk.email, password = desk.password) {
  await page.goto('/login');
  await page.getByPlaceholder(/@/).first().fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/tickets$/);
}

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(350);
}

test.describe.serial('redesign screenshots', () => {
  let seed: Seed;

  test.beforeAll(async () => {
    seed = await seedLedger(process.env.E2E_BASE_URL ?? '', desk.email, desk.password);
  });

  const snap = async (page: Page, name: string, fullPage = true) => {
    await settle(page);
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage });
  };

  for (const theme of ['light', 'dark'] as const) {
    for (const [label, viewport] of [['1440', WIDE], ['390', NARROW]] as const) {
      test(`main screens, ${label}px, ${theme}`, async ({ browser, baseURL }) => {
        const { context, page } = await open(browser, baseURL, viewport, theme);
        await signIn(page);
        const rows = page.getByRole('list', { name: 'Tickets' }).getByRole('link');
        await expect(rows.first()).toBeVisible();
        await snap(page, `tickets-${label}-${theme}`);

        await rows.filter({ hasText: PRINTER }).click();
        await expect(page.getByRole('heading', { level: 1, name: PRINTER })).toBeVisible();
        await expect(page.getByRole('list', { name: 'Messages' }).getByRole('listitem')).toHaveCount(5);
        await snap(page, `ticket-detail-${label}-${theme}`);

        if (label === '390' && theme === 'dark') {
          await page.getByRole('button', { name: 'Details' }).click();
          await expect(page.getByRole('dialog', { name: 'Ticket details' })).toBeVisible();
          await snap(page, 'ticket-detail-controls-drawer-390-dark', false);
          await page.keyboard.press('Escape');
        }

        await page.getByRole('link', { name: /lodgr, home/i }).click().catch(() => undefined);
        if (label === '1440') {
          await page.getByRole('link', { name: 'Invoices', exact: true }).click();
          const row = page.getByRole('row', { name: /INV-0003/ });
          await expect(row).toBeVisible();
          await row.getByRole('button', { name: 'Details for INV-0003' }).click();
          await expect(page.getByRole('region', { name: 'Invoice INV-0003' })).toBeVisible();
        } else {
          await page.getByRole('button', { name: 'Open menu' }).click();
          await page.getByRole('dialog').getByRole('link', { name: 'Invoices' }).click();
          await page.getByRole('list', { name: 'Invoices' }).getByRole('button').filter({ hasText: 'INV-0003' }).click();
          await expect(page.getByRole('dialog', { name: 'Invoice INV-0003' })).toBeVisible();
        }
        await snap(page, `invoices-${label}-${theme}`, label === '1440');
        await context.close();
      });
    }
  }

  test('tickets: loading', async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL, WIDE, 'light');
    let held: Route | null = null;
    await page.route(/\/tickets\?/, (route) => {
      if (!isApi(route)) return route.fallback();
      held = route;
      return undefined;
    });
    await page.goto('/login');
    await page.getByPlaceholder(/@/).first().fill(desk.email);
    await page.locator('input[type="password"]').fill(desk.password);
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByRole('status', { name: 'Loading tickets' })).toBeVisible();
    await snap(page, 'tickets-loading', false);
    await (held as Route | null)?.abort();
    await context.close();
  });

  test('tickets: error', async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL, WIDE, 'light');
    await page.route(/\/tickets\?/, (route) => (isApi(route) ? route.fulfill({ status: 500, json: { error: 'down' } }) : route.fallback()));
    await signIn(page).catch(() => undefined);
    await expect(page.getByRole('alert')).toContainText("Couldn't load tickets.");
    await snap(page, 'tickets-error', false);
    await context.close();
  });

  test('tickets: empty filter, bulk selection, palette', async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL, WIDE, 'light');
    await page.route(/\/tickets\?/, (route) =>
      isApi(route) ? rewriteTickets(route, (list) => list.filter((t) => t.status !== 'pending')) : route.fallback(),
    );
    await signIn(page);
    await expect(page.getByRole('list', { name: 'Tickets' })).toBeVisible();
    await page.getByRole('button', { name: /^Pending/ }).click();
    await expect(page.getByText('No pending tickets.')).toBeVisible();
    await snap(page, 'tickets-empty-filter', false);

    await page.getByRole('button', { name: /^All/ }).click();
    const rows = page.getByRole('list', { name: 'Tickets' }).getByRole('listitem');
    await rows.nth(0).hover();
    await page.getByRole('checkbox', { name: /Select ticket/ }).nth(0).check();
    await page.getByRole('checkbox', { name: /Select ticket/ }).nth(1).check();
    await expect(page.getByRole('toolbar', { name: 'Bulk triage' })).toBeVisible();
    await page.mouse.move(700, 120);
    await snap(page, 'tickets-bulk-selected', false);
    await page.getByRole('button', { name: 'Clear' }).click();

    await page.locator('body').click({ position: { x: 5, y: 500 } });
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.type('vp');
    await snap(page, 'palette-open', false);
    await context.close();
  });

  test('ticket detail: note tab, loading, error', async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL, WIDE, 'light');
    await signIn(page);
    const rows = page.getByRole('list', { name: 'Tickets' }).getByRole('link');
    await rows.filter({ hasText: PRINTER }).click();
    await expect(page.getByRole('heading', { level: 1, name: PRINTER })).toBeVisible();
    await page.getByRole('tab', { name: 'Internal note' }).click();
    await page.getByPlaceholder('A note for the desk only.').fill('Part collected, fitting tomorrow at nine.');
    await snap(page, 'ticket-detail-note-tab');

    const vpn = seed.tickets['VPN drops every hour'].id;
    let held: Route | null = null;
    await page.route(new RegExp(`/tickets/${vpn}$`), (route) => {
      if (!isApi(route)) return route.fallback();
      held = route;
      return undefined;
    });
    await page.getByRole('complementary', { name: 'Queue' }).getByRole('link', { name: /VPN drops/ }).click();
    await expect(page.getByRole('status', { name: 'Loading ticket' })).toBeVisible();
    await snap(page, 'ticket-detail-loading', false);
    await (held as Route | null)?.abort();
    await page.unroute(new RegExp(`/tickets/${vpn}$`));

    const month = seed.tickets['Month-end export is failing'].id;
    await page.route(new RegExp(`/tickets/${month}$`), (route) =>
      isApi(route) ? route.fulfill({ status: 500, json: { error: 'down' } }) : route.fallback(),
    );
    await page.getByRole('complementary', { name: 'Queue' }).getByRole('link', { name: /Month-end/ }).click();
    await expect(page.getByRole('alert')).toContainText("Couldn't load that ticket.");
    await snap(page, 'ticket-detail-error', false);
    await context.close();
  });

  test('invoices: loading and error', async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL, WIDE, 'light');
    await signIn(page);
    let held: Route | null = null;
    await page.route(/\/admin\/invoices$/, (route) => {
      if (!isApi(route)) return route.fallback();
      held = route;
      return undefined;
    });
    await page.getByRole('link', { name: 'Invoices', exact: true }).click();
    await expect(page.getByRole('table', { name: 'Invoices' })).toBeVisible();
    await snap(page, 'invoices-loading', false);
    await (held as Route | null)?.abort();
    await context.close();

    const second = await open(browser, baseURL, WIDE, 'light');
    await signIn(second.page);
    await second.page.route(/\/admin\/invoices$/, (route) =>
      isApi(route) ? route.fulfill({ status: 500, json: { error: 'down' } }) : route.fallback(),
    );
    await second.page.getByRole('link', { name: 'Invoices', exact: true }).click();
    await expect(second.page.getByRole('alert')).toContainText("Couldn't load invoices.");
    await snap(second.page, 'invoices-error', false);
    await second.context.close();
  });

  test('invoices: void confirmation', async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL, WIDE, 'light');
    await signIn(page);
    await page.getByRole('link', { name: 'Invoices', exact: true }).click();
    await page.getByRole('row', { name: /INV-0002/ }).getByRole('button', { name: 'More actions for INV-0002' }).click();
    await page.getByRole('menuitem', { name: 'Void' }).click();
    await expect(page.getByRole('alertdialog', { name: 'Void INV-0002?' })).toBeVisible();
    await snap(page, 'invoices-void-confirm', false);
    await context.close();
  });

  test('invoices: client role', async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL, WIDE, 'light');
    await signIn(page, seed.clientEmail, seed.clientPassword);
    await page.getByRole('link', { name: 'Invoices', exact: true }).click();
    const row = page.getByRole('row', { name: /INV-0003/ });
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'Details for INV-0003' }).click();
    await expect(page.getByRole('region', { name: 'Invoice INV-0003' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Mark as paid' })).toHaveCount(0);
    await snap(page, 'invoices-client-role');
    await context.close();
  });

  test('tickets: empty queue', async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL, WIDE, 'light');
    await page.route(/\/tickets\?/, (route) =>
      isApi(route) ? route.fulfill({ json: { tickets: [], total: 0, page: 1, limit: 50 } }) : route.fallback(),
    );
    await signIn(page);
    await expect(page.getByText('Nothing in the queue.')).toBeVisible();
    await snap(page, 'tickets-empty', false);
    await context.close();
  });
});
