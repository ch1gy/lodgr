const DAY = 86_400_000;

function ymd(offsetDays: number): string {
  const d = new Date(Date.now() + offsetDays * DAY);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function call<T>(base: string, method: string, url: string, token: string | undefined, body?: unknown): Promise<T> {
  const isForm = body instanceof FormData;
  const r = await fetch(`${base}${url}`, {
    method,
    headers: {
      ...(isForm || body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`${method} ${url} -> ${r.status} ${await r.text()}`);
  return (r.status === 204 ? undefined : await r.json()) as T;
}

export const SEED = {
  invoices: { draft: 'CD-0101', overdue: 'CD-0102', sent: 'CD-0103', paid: 'CD-0104', usdSent: 'CD-0105' },
  clientA: { name: 'Atlas Freight Ltd', email: 'atlas@example.test', password: 'Atlas-Pass-4172-xQ!' },
  clientB: { name: 'Brightpath Dental', email: 'brightpath@example.test', password: 'Bright-Pass-4172-xQ!' },
  threadTicket: 'Warehouse scanner will not pair',
  closeTicket: 'Quarterly backup restore test',
};

interface TicketSpec {
  title: string;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  due: number | null;
  status: 'open' | 'ack' | 'pend' | 'closed';
  client: 'A' | 'B';
  description: string;
}

const TICKETS: TicketSpec[] = [
  { title: SEED.threadTicket, priority: 'urgent', due: -1, status: 'open', client: 'A', description: 'Two **handheld scanners** lose their Bluetooth pairing every shift.\n\n- Model HX-40\n- Started after the last firmware push' },
  { title: 'Invoice PDF shows the wrong VAT', priority: 'high', due: 0, status: 'open', client: 'A', description: 'The VAT line reads 14% on the March invoice.' },
  { title: 'Onboard two new staff mailboxes', priority: 'medium', due: 2, status: 'ack', client: 'B', description: 'Names and start dates are in the attached HR sheet.' },
  { title: SEED.closeTicket, priority: 'low', due: 14, status: 'ack', client: 'A', description: 'Restore last Friday backup to the staging box and confirm the data.' },
  { title: 'VPN drops every hour', priority: 'high', due: 1, status: 'pend', client: 'B', description: 'Waiting on the router logs from the client site.' },
  { title: 'Printer firmware update', priority: 'low', due: null, status: 'closed', client: 'B', description: 'Done on site, kept for the record.' },
  { title: 'Website contact form is not sending', priority: 'urgent', due: 0, status: 'ack', client: 'A', description: 'No enquiries since Tuesday.' },
  { title: 'Shared calendar for the field team', priority: 'medium', due: 6, status: 'open', client: 'B', description: 'One calendar, four people, read and write.' },
  { title: 'Laptop refresh for finance', priority: 'medium', due: 20, status: 'pend', client: 'A', description: 'Quotes requested from two suppliers.' },
];

export async function seedAll(base: string, email: string, password: string): Promise<void> {
  const desk = (await call<{ access_token: string }>(base, 'POST', '/auth/login', undefined, { email, password })).access_token;
  const existing = await call<{ total: number }>(base, 'GET', '/tickets?page=1&limit=1', desk);
  if (existing.total >= TICKETS.length) return;

  const a = await call<{ id: string }>(base, 'POST', '/admin/clients', desk, SEED.clientA);
  const b = await call<{ id: string }>(base, 'POST', '/admin/clients', desk, SEED.clientB);
  const clientId = { A: a.id, B: b.id };

  const ids: Record<string, string> = {};
  for (const t of TICKETS) {
    const created = await call<{ id: string }>(base, 'POST', '/tickets', desk, {
      title: t.title,
      description: t.description,
      priority: t.priority,
      client_id: clientId[t.client],
      ...(t.due === null ? {} : { due_date: ymd(t.due) }),
      ...(t.status === 'closed' ? { initial_status: 'closed' } : {}),
    });
    ids[t.title] = created.id;
    if (t.status === 'ack') await call(base, 'PATCH', `/tickets/${created.id}/ack`, desk);
    if (t.status === 'pend') await call(base, 'PATCH', `/tickets/${created.id}/pend`, desk);
  }

  const clientToken = (await call<{ access_token: string }>(base, 'POST', '/auth/login', undefined, { email: SEED.clientA.email, password: SEED.clientA.password })).access_token;
  const thread = ids[SEED.threadTicket];
  const post = async (token: string, text: string, file?: { name: string; body: string }) => {
    const form = new FormData();
    form.append('body', text);
    if (file) form.append('file', new Blob([file.body], { type: 'text/plain' }), file.name);
    await call(base, 'POST', `/tickets/${thread}/message`, token, form);
  };
  await post(desk, 'Thanks for the report. Can you tell me which scanners are affected?');
  await post(clientToken, 'Units 3 and 7. They pair fine in the morning and drop by noon.');
  await post(desk, 'Sending a log collector. Please run it on unit 3 and send the output back.', { name: 'collector-log.txt', body: 'scanner log' });
  await post(clientToken, 'Done. The output is attached to the other message thread by email as well.');
  await post(desk, 'Got it. I can see the pairing timeout in the log and will push a fix tonight.');

  let n = 100;
  const invoice = async (over: Record<string, unknown>, finalStatus?: 'sent' | 'paid' | 'void') => {
    const created = await call<{ id: string }>(base, 'POST', '/admin/invoices', desk, {
      number: `CD-${String(++n).padStart(4, '0')}`,
      client_id: a.id,
      currency: 'KES',
      issued_date: ymd(-40),
      due_date: ymd(-10),
      billed_to_name: SEED.clientA.name,
      billed_to_addr1: 'Mombasa Road, Nairobi',
      billed_to_email: SEED.clientA.email,
      items: [{ name: 'Monthly support retainer', qty: 1, rate: 45000 }],
      tax_rate: 16,
      ...over,
    });
    if (finalStatus) await call(base, 'PATCH', `/admin/invoices/${created.id}`, desk, { status: 'sent' });
    if (finalStatus === 'paid' || finalStatus === 'void') await call(base, 'PATCH', `/admin/invoices/${created.id}`, desk, { status: finalStatus });
  };

  await invoice({ issued_date: ymd(-3), due_date: ymd(27), items: [{ name: 'Network audit', sub: 'Phase one', qty: 2, rate: 18500 }, { name: 'Travel', qty: 1, rate: 3200 }] });
  await invoice({ issued_date: ymd(-45), due_date: ymd(-15) }, 'sent');
  await invoice({ issued_date: ymd(-5), due_date: ymd(25), items: [{ name: 'Website hosting, annual', qty: 1, rate: 120000 }] }, 'sent');
  await invoice({ issued_date: ymd(-60), due_date: ymd(-30), items: [{ name: 'Scanner configuration', qty: 6, rate: 7500 }] }, 'paid');
  await invoice({ client_id: b.id, billed_to_name: SEED.clientB.name, currency: 'USD', issued_date: ymd(-20), due_date: ymd(10), items: [{ name: 'Cloud migration', qty: 1, rate: 2400 }], tax_rate: 0 }, 'sent');
  await invoice({ client_id: b.id, billed_to_name: SEED.clientB.name, currency: 'USD', issued_date: ymd(-50), due_date: ymd(-20), items: [{ name: 'Security review', qty: 3, rate: 850 }], tax_rate: 0 }, 'paid');
  await invoice({ client_id: b.id, billed_to_name: SEED.clientB.name, currency: 'USD', issued_date: ymd(-35), due_date: ymd(-5), items: [{ name: 'Duplicate order', qty: 1, rate: 600 }], tax_rate: 0 }, 'void');
}

export const SEEDED_TICKET_TITLES = TICKETS.map((t) => t.title);
