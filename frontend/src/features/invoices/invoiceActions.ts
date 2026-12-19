import type { InvoiceResponse, InvoiceStatus } from '../../api/types';

export interface InvoiceActions {
  preview: (invoice: InvoiceResponse) => void;
  download: (invoice: InvoiceResponse) => void;
  edit: (invoice: InvoiceResponse) => void;
  recurrence: (invoice: InvoiceResponse) => void;
  remove: (invoice: InvoiceResponse, opener?: HTMLElement | null) => void;
  move: (invoice: InvoiceResponse, status: InvoiceStatus, opener?: HTMLElement | null) => void;
}
