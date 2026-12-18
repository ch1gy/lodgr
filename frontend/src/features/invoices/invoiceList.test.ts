import { describe, expect, it } from 'vitest';
import type { InvoiceResponse } from '../../api/types';
import { countInvoices, visibleInvoices } from './invoiceList';

function invoice(over: Partial<InvoiceResponse>): InvoiceResponse {
  return {
    id: 'i',
    client_id: 'c',
    number: 'INV-0001',
    status: 'draft',
    currency: 'USD',
    terms: '',
    issued_date: '2026-12-01',
    due_date: '2026-12-15',
    project_type: '',
    project_location: '',
    billed_to_name: '',
    billed_to_role: '',
    billed_to_addr1: '',
    billed_to_addr2: '',
    billed_to_pin: '',
    billed_to_email: '',
    billed_to_phone: '',
    items: [],
    notes: [],
    editor_note: '',
    kra_number: null,
    tax_rate: 0,
    recurring: false,
    recur_interval: null,
    next_recur_date: null,
    created_at: '2026-12-01T00:00:00Z',
    sub_client_id: null,
    sub_client_name: null,
    ...over,
  };
}

const list = [
  invoice({ id: 'a', status: 'paid', sub_client_name: 'Zed' }),
  invoice({ id: 'b', status: 'sent', sub_client_name: null }),
  invoice({ id: 'c', status: 'sent', sub_client_name: 'Alpha' }),
  invoice({ id: 'd', status: 'void' }),
];

describe('invoice list', () => {
  it('counts every status and the total', () => {
    expect(countInvoices(list)).toEqual({ all: 4, draft: 0, sent: 2, paid: 1, void: 1 });
  });

  it('filters by status and keeps the incoming order by date', () => {
    expect(visibleInvoices(list, 'sent', 'date').map((i) => i.id)).toEqual(['b', 'c']);
    expect(visibleInvoices(list, 'all', 'date').map((i) => i.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('sorts by sub-client with unassigned invoices last', () => {
    expect(visibleInvoices(list, 'all', 'sub_client').map((i) => i.id)).toEqual(['c', 'a', 'b', 'd']);
  });
});
