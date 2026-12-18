import type { InvoiceItem, InvoiceResponse } from '../../api/types';

export function computeTotals(subtotal: number, taxRate: number): { vat: number; grandTotal: number } {
  if (taxRate <= 0) return { vat: 0, grandTotal: subtotal };
  const vat = Math.round((subtotal * taxRate) / 100);
  return { vat, grandTotal: subtotal + vat };
}

export function itemsSubtotal(items: InvoiceItem[]): number {
  return items.reduce((sum, item) => sum + item.qty * item.rate, 0);
}

export function invoiceTotals(invoice: Pick<InvoiceResponse, 'items' | 'tax_rate'>) {
  const subtotal = itemsSubtotal(invoice.items);
  return { subtotal, ...computeTotals(subtotal, invoice.tax_rate ?? 0) };
}

export function isOverdue(invoice: Pick<InvoiceResponse, 'status' | 'due_date'>, today: string): boolean {
  return invoice.status === 'sent' && invoice.due_date !== '' && invoice.due_date < today;
}

export type CurrencyTotals = Record<string, number>;

export interface InvoiceStats {
  outstanding: CurrencyTotals;
  overdue: CurrencyTotals;
  paid: CurrencyTotals;
}

function add(into: CurrencyTotals, currency: string, amount: number) {
  into[currency] = (into[currency] ?? 0) + amount;
}

export function invoiceStats(invoices: InvoiceResponse[], today: string): InvoiceStats {
  const stats: InvoiceStats = { outstanding: {}, overdue: {}, paid: {} };
  for (const invoice of invoices) {
    const { grandTotal } = invoiceTotals(invoice);
    if (invoice.status === 'paid') add(stats.paid, invoice.currency, grandTotal);
    if (invoice.status === 'sent') {
      add(stats.outstanding, invoice.currency, grandTotal);
      if (isOverdue(invoice, today)) add(stats.overdue, invoice.currency, grandTotal);
    }
  }
  return stats;
}

export function nextInvoiceStatuses(status: InvoiceResponse['status']): InvoiceResponse['status'][] {
  switch (status) {
    case 'draft':
      return ['sent'];
    case 'sent':
      return ['draft', 'paid', 'void'];
    case 'paid':
      return ['void'];
    case 'void':
      return [];
  }
}
