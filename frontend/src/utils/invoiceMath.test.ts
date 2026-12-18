import { describe, expect, it } from 'vitest';
import { computeTotals, invoiceTotals, isOverdue, totalsByCurrency, validInvoiceTransitions } from './invoiceMath';

const item = (qty: number, rate: number) => ({ name: 'x', qty, rate });

describe('invoiceMath', () => {
  it('adds 16 percent VAT to 12000 for 13920', () => {
    expect(computeTotals(12000, 16)).toEqual({ vat: 1920, grandTotal: 13920 });
  });
  it('adds no VAT at a zero rate', () => {
    expect(computeTotals(500, 0)).toEqual({ vat: 0, grandTotal: 500 });
  });
  it('totals line items with the invoice VAT rate', () => {
    expect(invoiceTotals({ items: [item(2, 5000), item(1, 2000)], tax_rate: 16 })).toEqual({ subtotal: 12000, vat: 1920, total: 13920 });
  });
  it('groups totals by currency and never sums across currencies', () => {
    const invoices = [
      { items: [item(1, 1000)], tax_rate: 0, currency: 'KES', status: 'paid' as const },
      { items: [item(1, 2000)], tax_rate: 0, currency: 'KES', status: 'paid' as const },
      { items: [item(1, 300)], tax_rate: 0, currency: 'USD', status: 'paid' as const },
      { items: [item(1, 999)], tax_rate: 0, currency: 'USD', status: 'sent' as const },
    ];
    expect(totalsByCurrency(invoices, ['paid'])).toEqual({ KES: 3000, USD: 300 });
    expect(totalsByCurrency(invoices, ['sent'])).toEqual({ USD: 999 });
  });
  it('offers the transitions the state machine allows', () => {
    expect(validInvoiceTransitions('draft')).toEqual(['sent']);
    expect(validInvoiceTransitions('sent')).toEqual(['draft', 'paid', 'void']);
    expect(validInvoiceTransitions('paid')).toEqual(['void']);
    expect(validInvoiceTransitions('void')).toEqual([]);
  });
  it('marks only a sent invoice past its due date as overdue', () => {
    expect(isOverdue({ status: 'sent', due_date: '2026-12-01' }, '2026-12-19')).toBe(true);
    expect(isOverdue({ status: 'sent', due_date: '2026-12-19' }, '2026-12-19')).toBe(false);
    expect(isOverdue({ status: 'paid', due_date: '2026-12-01' }, '2026-12-19')).toBe(false);
  });
});
