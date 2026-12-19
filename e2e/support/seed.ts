import { randomBytes } from 'node:crypto';
import { request } from '@playwright/test';

const DAY = 24 * 60 * 60_000;

export function utcDay(offsetDays: number): string {
  return new Date(Date.now() + offsetDays * DAY).toISOString().slice(0, 10);
}

function baseUrl(): string {
  const url = process.env.E2E_BASE_URL;
  if (!url) throw new Error('E2E_BASE_URL is not set: global setup has not run');
  return url;
}

async function call<T>(method: string, url: string, token: string | undefined, body?: unknown): Promise<T> {
  const r = await fetch(`${baseUrl()}${url}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`${method} ${url} -> ${r.status} ${await r.text()}`);
  return (r.status === 204 ? undefined : await r.json()) as T;
}

async function login(email: string, password: string): Promise<string> {
  return (await call<{ access_token: string }>('POST', '/auth/login', undefined, { email, password })).access_token;
}

export interface Seeded {
  clientName: string;
  subClientName: string;
  tickets: Record<string, string>;
  invoices: Record<string, string>;
}

export async function seed(tag: string): Promise<Seeded> {
  const desk = await login(process.env.E2E_DESK_EMAIL ?? '', process.env.E2E_DESK_PASSWORD ?? '');
  await call('PUT', '/admin/desk-profile', desk, {
    name: 'Lodgr Studio',
    tagline: 'Websites, hosting and support',
    email: 'desk@studio.example',
    website: 'studio.example',
    city: 'Nairobi, Kenya',
    phone: '+254 700 000 000',
    vat_number: 'P000111222Z',
    payment_details: 'Bank transfer, account 0123456789',
  });
  const clientName = `${tag} Client Ltd`;
  const clientEmail = `${tag.toLowerCase()}-${randomBytes(3).toString('hex')}@example.test`;
  const clientPassword = `Seed-${randomBytes(9).toString('hex')}-Aa1!`;
  const client = await call<{ id: string }>('POST', '/admin/clients', desk, {
    name: clientName,
    email: clientEmail,
    password: clientPassword,
  });
  const subClientName = 'Westlands branch';
  const sub = await call<{ id: string }>('POST', `/admin/clients/${client.id}/sub-clients`, desk, { name: subClientName });
  const clientToken = await login(clientEmail, clientPassword);

  const make = (title: string, extra: Record<string, unknown>) =>
    call<{ id: string }>('POST', '/tickets', desk, {
      title,
      description: `${title}.\n\nReported through the front desk. **Please advise** on the next step.`,
      client_id: client.id,
      ...extra,
    }).then((r) => r.id);

  const tickets: Record<string, string> = {};
  tickets.soon = await make('Checkout page returns 500', { priority: 'urgent', category: 'Website', due_date: utcDay(1) });
  tickets.later = await make('Update DNS records for mail', { priority: 'high', category: 'Email', due_date: utcDay(2) });
  tickets.overdue = await make('Printer offline in accounts', { priority: 'urgent', category: 'Hardware', due_date: utcDay(0) });
  tickets.acknowledged = await make('Quarterly backup review', { priority: 'medium', category: 'Backups', due_date: utcDay(3) });
  tickets.pending = await make('Waiting for logo files', { priority: 'low', category: 'Design' });
  tickets.closed = await make('Old invoice query', { priority: 'low', initial_status: 'closed' });
  tickets.sub = await make('Menu update for the branch', { priority: 'medium', category: 'Website', sub_client_id: sub.id, due_date: utcDay(6) });
  tickets.recurring = await make('Monthly maintenance window', {
    priority: 'medium',
    category: 'Maintenance',
    recurring: true,
    recurring_interval_days: 30,
    due_date: utcDay(9),
  });
  await call('PATCH', `/tickets/${tickets.acknowledged}/ack`, desk);
  await call('PATCH', `/tickets/${tickets.pending}/pend`, desk);

  const message = async (token: string, ticket: string, body: string, file?: { name: string; text: string }) => {
    const api = await request.newContext({ baseURL: baseUrl(), extraHTTPHeaders: { Authorization: `Bearer ${token}` } });
    const res = await api.post(`/tickets/${ticket}/message`, {
      multipart: {
        body,
        ...(file ? { file: { name: file.name, mimeType: 'text/plain', buffer: Buffer.from(file.text) } } : {}),
      },
    });
    if (!res.ok()) throw new Error(`message -> ${res.status()} ${await res.text()}`);
    await api.dispose();
  };
  const t = tickets.soon;
  await message(clientToken, t, 'Customers cannot pay: the checkout page shows a 500 error since 09:00.');
  await message(desk, t, 'Thanks, looking at it now. Can you send the error log from the server?');
  await message(clientToken, t, 'Log attached. It starts failing right after the payment plugin update.', {
    name: 'checkout-error.txt',
    text: 'PHP Fatal error: Uncaught TypeError in payment-gateway.php:212',
  });
  await call('POST', `/tickets/${t}/notes`, desk, { body: 'Plugin 4.2 broke the gateway. Roll back to 4.1 and tell the client after.' });
  await message(desk, t, 'Found it: the plugin update. I am rolling it back now and will confirm in ten minutes.');
  await message(clientToken, t, 'Great, thank you for the quick help.');

  const inv = async (key: string, extra: Record<string, unknown>, status?: string) => {
    const created = await call<{ id: string }>('POST', '/admin/invoices', desk, {
      client_id: client.id,
      billed_to_name: clientName,
      billed_to_addr1: '14 Riverside Drive',
      billed_to_addr2: 'Nairobi, Kenya',
      billed_to_email: clientEmail,
      issued_date: '2026-11-02',
      due_date: '2026-11-16',
      ...extra,
    });
    if (status) await call('PATCH', `/admin/invoices/${created.id}`, desk, { status });
    invoices[key] = created.id;
  };
  const invoices: Record<string, string> = {};
  await inv('kesDraft', { items: [{ name: 'Website redesign, phase 1', qty: 1, rate: 85000 }], due_date: '2026-12-30', issued_date: '2026-12-10' });
  await inv('kesSentOverdue', { items: [{ name: 'Monthly maintenance', sub: 'November', qty: 1, rate: 24000 }] }, 'sent');
  await inv(
    'kesPaid',
    {
      items: [
        { name: 'Hosting and domain renewal', qty: 1, rate: 18000 },
        { name: 'Support hours', sub: 'Billed per hour', qty: 12, rate: 3500 },
      ],
      tax_rate: 16,
      notes: [{ k: 'Payment', v: 'Bank transfer received 14 Nov' }],
      sub_client_id: sub.id,
    },
    'sent',
  );
  await call('PATCH', `/admin/invoices/${invoices.kesPaid}`, desk, { status: 'paid' });
  await inv('usdPaid', { currency: 'USD', items: [{ name: 'Logo and brand kit', qty: 1, rate: 1200 }] }, 'sent');
  await call('PATCH', `/admin/invoices/${invoices.usdPaid}`, desk, { status: 'paid' });
  await inv('usdSent', { currency: 'USD', due_date: '2027-01-20', items: [{ name: 'Hosting, annual', qty: 1, rate: 480 }] }, 'sent');
  await inv('kesVoid', { items: [{ name: 'Duplicate order', qty: 2, rate: 9500 }] }, 'sent');
  await call('PATCH', `/admin/invoices/${invoices.kesVoid}`, desk, { status: 'void' });

  return { clientName, subClientName, tickets, invoices };
}
