import type { InvoiceResponse, InvoiceStatus } from '../api/types';

export function computeTotals(subtotal: number, taxRate: number): { vat: number; grandTotal: number } {
  if (taxRate <= 0) return { vat: 0, grandTotal: subtotal };
  const vat = Math.round((subtotal * taxRate) / 100);
  return { vat, grandTotal: subtotal + vat };
}

export function invoiceSubtotal(invoice: Pick<InvoiceResponse, 'items'>): number {
  return invoice.items.reduce((sum, item) => sum + item.qty * item.rate, 0);
}

export function invoiceTotals(invoice: Pick<InvoiceResponse, 'items' | 'tax_rate'>): {
  subtotal: number;
  vat: number;
  total: number;
} {
  const subtotal = invoiceSubtotal(invoice);
  const { vat, grandTotal } = computeTotals(subtotal, invoice.tax_rate ?? 0);
  return { subtotal, vat, total: grandTotal };
}

export function totalsByCurrency(
  invoices: Array<Pick<InvoiceResponse, 'items' | 'tax_rate' | 'currency' | 'status'>>,
  statuses: InvoiceStatus[],
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const invoice of invoices) {
    if (!statuses.includes(invoice.status)) continue;
    out[invoice.currency] = (out[invoice.currency] ?? 0) + invoiceTotals(invoice).total;
  }
  return out;
}

export function validInvoiceTransitions(status: InvoiceStatus): InvoiceStatus[] {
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

export function isOverdue(invoice: Pick<InvoiceResponse, 'status' | 'due_date'>, today: string): boolean {
  return invoice.status === 'sent' && invoice.due_date < today;
}
