import type { InvoiceStatus } from '../api/types';

export function validTransitionsFor(status: InvoiceStatus): InvoiceStatus[] {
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
