import type { InvoiceResponse, InvoiceStatus } from '../../api/types';

export interface InvoiceActions {
  preview: (invoice: InvoiceResponse) => void;
  download: (invoice: InvoiceResponse) => void;
  edit: (invoice: InvoiceResponse) => void;
  recurrence: (invoice: InvoiceResponse) => void;
  remove: (invoice: InvoiceResponse) => void;
  move: (invoice: InvoiceResponse, status: InvoiceStatus) => void;
}
