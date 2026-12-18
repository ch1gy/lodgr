import { describe, expect, it } from 'vitest';
import type { InvoiceResponse } from '../../api/types';
import { computeTotals, invoiceStats, invoiceTotals, isOverdue, nextInvoiceStatuses } from './money';

function invoice(over: Partial<InvoiceResponse>): InvoiceResponse {
  return {
    id: 'x',
    client_id: 'c',
    number: 'INV-1',
    status: 'sent',
    currency: 'KES',
    terms: '',
    issued_date: '2026-01-01',
    due_date: '2026-02-01',
    project_type: '',
    project_location: '',
    billed_to_name: '',
    billed_to_role: '',
    billed_to_addr1: '',
    billed_to_addr2: '',
    billed_to_pin: '',
    billed_to_email: '',
    billed_to_phone: '',
    items: [{ name: 'Work', qty: 2, rate: 500 }],
    notes: [],
    editor_note: '',
    kra_number: null,
    tax_rate: 0,
    recurring: false,
    recur_interval: null,
    next_recur_date: null,
    created_at: '2026-01-01T00:00:00Z',
    sub_client_id: null,
    sub_client_name: null,
    ...over,
  };
}

describe('computeTotals', () => {
  it('adds nothing at zero tax', () => {
    expect(computeTotals(1000, 0)).toEqual({ vat: 0, grandTotal: 1000 });
  });
  it('rounds the VAT like the backend', () => {
    expect(computeTotals(1005, 16)).toEqual({ vat: 161, grandTotal: 1166 });
  });
});

describe('invoiceTotals', () => {
  it('sums line items and applies the rate', () => {
    expect(invoiceTotals(invoice({ tax_rate: 16 }))).toEqual({ subtotal: 1000, vat: 160, grandTotal: 1160 });
  });
});

describe('isOverdue', () => {
  it('is true only for sent invoices past their due date', () => {
    expect(isOverdue(invoice({ status: 'sent', due_date: '2026-03-01' }), '2026-03-02')).toBe(true);
    expect(isOverdue(invoice({ status: 'sent', due_date: '2026-03-02' }), '2026-03-02')).toBe(false);
    expect(isOverdue(invoice({ status: 'paid', due_date: '2026-03-01' }), '2026-03-02')).toBe(false);
  });
});

describe('invoiceStats', () => {
  it('groups by currency and never mixes them', () => {
    const stats = invoiceStats(
      [
        invoice({ id: 'a', status: 'sent', currency: 'KES', due_date: '2026-01-01' }),
        invoice({ id: 'b', status: 'sent', currency: 'USD', due_date: '2099-01-01' }),
        invoice({ id: 'c', status: 'paid', currency: 'KES' }),
        invoice({ id: 'd', status: 'draft', currency: 'USD' }),
        invoice({ id: 'e', status: 'void', currency: 'USD' }),
      ],
      '2026-06-01',
    );
    expect(stats.outstanding).toEqual({ KES: 1000, USD: 1000 });
    expect(stats.overdue).toEqual({ KES: 1000 });
    expect(stats.paid).toEqual({ KES: 1000 });
  });
});

describe('nextInvoiceStatuses', () => {
  it('matches the backend transitions', () => {
    expect(nextInvoiceStatuses('draft')).toEqual(['sent']);
    expect(nextInvoiceStatuses('sent')).toEqual(['draft', 'paid', 'void']);
    expect(nextInvoiceStatuses('paid')).toEqual(['void']);
    expect(nextInvoiceStatuses('void')).toEqual([]);
  });
});
