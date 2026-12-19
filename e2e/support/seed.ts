const DAY = 86_400_000;

export interface SeededTicket {
  id: string;
  title: string;
}

export interface Seed {
  base: string;
  deskToken: string;
  clientEmail: string;
  clientPassword: string;
  tickets: Record<string, SeededTicket>;
  threadTicketId: string;
  invoiceNumbers: string[];
}

export const SLA_OFFSETS_MS: Record<string, number> = {
  'Printer offline on the third floor': 30 * 60_000,
  'VPN drops every hour': 4 * 3_600_000,
  'Month-end export is failing': -3 * 3_600_000,
  'New starter laptop setup': 2 * DAY,
  'Wi-Fi dead in unit 4B': DAY,
  'Quarterly fire alarm test': 6 * DAY,
};

async function call<T>(base: string, method: string, url: string, token?: string, body?: unknown): Promise<T> {
  const r = await fetch(`${base}${url}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`${method} ${url} -> ${r.status} ${await r.text()}`);
  return (r.status === 204 ? undefined : await r.json()) as T;
}

async function login(base: string, email: string, password: string): Promise<string> {
  return (await call<{ access_token: string }>(base, 'POST', '/auth/login', undefined, { email, password })).access_token;
}

async function message(base: string, token: string, ticketId: string, body: string, file?: { name: string; text: string }) {
  const form = new FormData();
  form.append('body', body);
  if (file) form.append('file', new Blob([file.text], { type: 'text/plain' }), file.name);
  const r = await fetch(`${base}/tickets/${ticketId}/message`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  if (!r.ok) throw new Error(`message -> ${r.status} ${await r.text()}`);
}

function dateOnly(offsetDays: number): string {
  const d = new Date(Date.now() + offsetDays * DAY);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export async function seedLedger(base: string, deskEmail: string, deskPassword: string): Promise<Seed> {
  const deskToken = await login(base, deskEmail, deskPassword);
  const clientPassword = `Ledger-${Math.random().toString(16).slice(2, 12)}-Aa1!`;
  const clientEmail = 'bahari@example.test';
  const client = await call<{ id: string }>(base, 'POST', '/admin/clients', deskToken, {
    name: 'Bahari Property Co.',
    email: clientEmail,
    password: clientPassword,
    address_line1: 'Moi Avenue 14',
    address_line2: 'Nairobi',
    pin_number: 'P051234567Z',
    contact_person: 'Amina Wekesa',
    phone: '+254 700 123 456',
  });
  const second = await call<{ id: string }>(base, 'POST', '/admin/clients', deskToken, {
    name: 'Kilima Logistics',
    email: 'kilima@example.test',
    password: `Ledger-${Math.random().toString(16).slice(2, 12)}-Aa1!`,
  });
  const unit = await call<{ id: string }>(base, 'POST', `/admin/clients/${client.id}/sub-clients`, deskToken, {
    name: 'Unit 4B',
  });

  const tickets: Record<string, SeededTicket> = {};
  const file = async (title: string, extra: Record<string, unknown>) => {
    const { id } = await call<{ id: string }>(base, 'POST', '/tickets', deskToken, {
      title,
      description: `**${title}.** Reported this morning; details below.\n\n- Affects the whole floor\n- Started after the weekend`,
      client_id: client.id,
      due_date: dateOnly(1),
      ...extra,
    });
    tickets[title] = { id, title };
  };

  await file('Printer offline on the third floor', { priority: 'urgent', category: 'Hardware' });
  await file('VPN drops every hour', { priority: 'high', category: 'Network' });
  await file('Month-end export is failing', { priority: 'high', category: 'Finance systems' });
  await file('New starter laptop setup', { priority: 'medium', category: 'Onboarding', initial_status: 'acknowledged' });
  await file('Waiting on tenant for floor plans', { priority: 'low', due_date: undefined, initial_status: 'pending' });
  await file('Gate camera replaced', { priority: 'low', initial_status: 'closed' });
  await file('Wi-Fi dead in unit 4B', { priority: 'low', sub_client_id: unit.id, category: 'Network' });
  await file('Quarterly fire alarm test', {
    priority: 'medium',
    ticket_type: 'maintenance',
    recurring: true,
    recurring_interval_days: 90,
    category: 'Maintenance',
  });
  await file('Kilima depot badge readers', { priority: 'medium', client_id: second.id });

  const threadTicketId = tickets['Printer offline on the third floor'].id;
  const clientToken = await login(base, clientEmail, clientPassword);
  await message(base, deskToken, threadTicketId, 'Thanks for flagging this. Can you tell me the printer model and whether the display shows an error code?');
  await message(base, clientToken, threadTicketId, 'It is the Ricoh on the third floor. The display says "Service call SC542" and nobody can print since 8am.');
  await message(base, deskToken, threadTicketId, 'That code points at the fuser unit. I have attached the service manual page and ordered a replacement for tomorrow morning.', {
    name: 'ricoh-sc542-service-note.txt',
    text: 'SC542: fuser temperature warm-up error. Replace the fuser unit.',
  });
  await message(base, clientToken, threadTicketId, 'Understood. Is there anything we can do in the meantime? The accounts team has payslips to print today.');
  await message(base, deskToken, threadTicketId, 'Send print jobs to the second floor printer for now. I have added it to everyone\'s list.');
  await call(base, 'POST', `/tickets/${threadTicketId}/notes`, deskToken, {
    body: 'Fuser part is in stock at the Westlands supplier. Collect before 10am.',
  });

  const invoiceNumbers: string[] = [];
  const invoice = async (opts: {
    currency: string;
    due: number;
    items: Array<{ name: string; sub?: string; qty: number; rate: number }>;
    tax?: number;
    status?: Array<'sent' | 'paid' | 'void'>;
    recurring?: boolean;
    clientId?: string;
    sub?: string;
  }) => {
    const created = await call<{ id: string; number: string }>(base, 'POST', '/admin/invoices', deskToken, {
      client_id: opts.clientId ?? client.id,
      currency: opts.currency,
      issued_date: dateOnly(-20),
      due_date: dateOnly(opts.due),
      billed_to_name: opts.clientId ? 'Kilima Logistics' : 'Bahari Property Co.',
      billed_to_role: 'Accounts payable',
      billed_to_addr1: 'Moi Avenue 14',
      billed_to_addr2: 'Nairobi',
      billed_to_pin: 'P051234567Z',
      billed_to_email: 'accounts@example.test',
      billed_to_phone: '+254 700 123 456',
      items: opts.items,
      notes: [
        { k: 'Payment', v: 'Paybill 123456, account is the invoice number' },
        { k: 'Terms', v: 'Net 14 days' },
      ],
      tax_rate: opts.tax ?? 0,
      recurring: opts.recurring ?? false,
      recur_interval: opts.recurring ? 'quarterly' : undefined,
      next_recur_date: opts.recurring ? dateOnly(60) : undefined,
      sub_client_id: opts.sub,
    });
    invoiceNumbers.push(created.number);
    for (const status of opts.status ?? []) {
      await call(base, 'PATCH', `/admin/invoices/${created.id}`, deskToken, { status });
    }
  };

  await invoice({ currency: 'KES', due: 12, items: [{ name: 'Network audit', sub: 'Three sites', qty: 1, rate: 45000 }] });
  await invoice({ currency: 'KES', due: -6, status: ['sent'], items: [{ name: 'Monthly support retainer', qty: 1, rate: 85000 }] });
  await invoice({
    currency: 'KES',
    due: -2,
    tax: 16,
    status: ['sent', 'paid'],
    items: [
      { name: 'Workstation setup', sub: 'Includes imaging and handover', qty: 6, rate: 7500 },
      { name: 'Switch configuration', qty: 2, rate: 12000 },
    ],
  });
  await invoice({ currency: 'USD', due: -10, status: ['sent', 'paid'], items: [{ name: 'Cloud migration workshop', qty: 2, rate: 650 }] });
  await invoice({
    currency: 'KES',
    due: 9,
    status: ['sent'],
    recurring: true,
    sub: unit.id,
    items: [{ name: 'Managed Wi-Fi', sub: 'Unit 4B', qty: 3, rate: 9500 }],
  });
  await invoice({ currency: 'KES', due: -15, status: ['sent', 'void'], items: [{ name: 'Duplicate hardware order', qty: 1, rate: 30000 }] });
  await invoice({ currency: 'USD', due: 5, status: ['sent'], clientId: second.id, items: [{ name: 'Badge reader licences', qty: 12, rate: 40 }] });

  return { base, deskToken, clientEmail, clientPassword, tickets, threadTicketId, invoiceNumbers };
}
