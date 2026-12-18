import type { InvoiceResponse } from '../api/types';

export function computeTotals(subtotal: number, taxRate: number): { vat: number; grandTotal: number } {
  if (taxRate <= 0) return { vat: 0, grandTotal: subtotal };
  const vat = Math.round((subtotal * taxRate) / 100);
  return { vat, grandTotal: subtotal + vat };
}

export interface InvoiceAmounts {
  subtotal: number;
  vat: number;
  total: number;
}

export function invoiceAmounts(invoice: Pick<InvoiceResponse, 'items' | 'tax_rate'>): InvoiceAmounts {
  const subtotal = invoice.items.reduce((sum, item) => sum + item.qty * item.rate, 0);
  const { vat, grandTotal } = computeTotals(subtotal, invoice.tax_rate ?? 0);
  return { subtotal, vat, total: grandTotal };
}

export interface InvoiceTotals {
  paid: Record<string, number>;
  outstanding: Record<string, number>;
  overdue: Record<string, number>;
}

function add(into: Record<string, number>, currency: string, amount: number): void {
  into[currency] = (into[currency] ?? 0) + amount;
}

export function isOverdue(invoice: Pick<InvoiceResponse, 'status' | 'due_date'>, today: string): boolean {
  return invoice.status === 'sent' && invoice.due_date < today;
}

export function totalsByCurrency(invoices: InvoiceResponse[], today: string): InvoiceTotals {
  const totals: InvoiceTotals = { paid: {}, outstanding: {}, overdue: {} };
  for (const invoice of invoices) {
    const { total } = invoiceAmounts(invoice);
    if (invoice.status === 'paid') add(totals.paid, invoice.currency, total);
    if (invoice.status === 'sent') {
      add(totals.outstanding, invoice.currency, total);
      if (isOverdue(invoice, today)) add(totals.overdue, invoice.currency, total);
    }
  }
  return totals;
}
