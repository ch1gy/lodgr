import type { InvoiceResponse, InvoiceStatus } from '../../api/types';

export type InvoiceFilter = 'all' | InvoiceStatus;
export type InvoiceSort = 'date' | 'sub_client';

export const INVOICE_FILTERS: InvoiceFilter[] = ['all', 'draft', 'sent', 'paid', 'void'];

export const INVOICE_FILTER_LABEL: Record<InvoiceFilter, string> = {
  all: 'All',
  draft: 'Draft',
  sent: 'Sent',
  paid: 'Paid',
  void: 'Void',
};

export function countInvoices(invoices: InvoiceResponse[]): Record<InvoiceFilter, number> {
  const counts: Record<InvoiceFilter, number> = { all: invoices.length, draft: 0, sent: 0, paid: 0, void: 0 };
  for (const invoice of invoices) counts[invoice.status] += 1;
  return counts;
}

export function visibleInvoices(invoices: InvoiceResponse[], filter: InvoiceFilter, sort: InvoiceSort): InvoiceResponse[] {
  const filtered = filter === 'all' ? invoices : invoices.filter((i) => i.status === filter);
  if (sort === 'sub_client') {
    return [...filtered].sort((a, b) => (a.sub_client_name ?? '\uffff').localeCompare(b.sub_client_name ?? '\uffff'));
  }
  return filtered;
}
