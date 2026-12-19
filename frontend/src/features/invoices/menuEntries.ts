import type { InvoiceResponse } from '../../api/types';
import type { MenuEntry } from '../../shared/ui/Menu';
import type { InvoiceActions } from './invoiceActions';

export function menuEntries(invoice: InvoiceResponse, actions: InvoiceActions): MenuEntry[] {
  const entries: MenuEntry[] = [];
  const live = invoice.status === 'sent' || invoice.status === 'paid';
  if (invoice.status === 'draft') entries.push({ label: 'Edit', onSelect: () => actions.edit(invoice) });
  if (live && invoice.recurring) entries.push({ label: 'Recurrence', onSelect: () => actions.recurrence(invoice) });
  if (invoice.status === 'draft') entries.push({ label: 'Delete draft', tone: 'danger', onSelect: (opener) => actions.remove(invoice, opener) });
  if (live) entries.push({ label: 'Void', tone: 'danger', onSelect: (opener) => actions.move(invoice, 'void', opener) });
  return entries;
}
