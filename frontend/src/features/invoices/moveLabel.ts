import type { InvoiceStatus } from '../../api/types';

export const MOVE_LABEL: Record<InvoiceStatus, string> = {
  draft: 'Back to draft',
  sent: 'Mark as sent',
  paid: 'Mark as paid',
  void: 'Void',
};
