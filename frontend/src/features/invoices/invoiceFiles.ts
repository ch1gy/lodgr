import { api } from '../../api/client';
import { downloadBlob, extractApiError } from '../../utils/format';
import { toast } from '../../shared/ui';

const PREVIEW_URL_LIFETIME_MS = 60_000;

function fetchPdf(id: string): Promise<Blob> {
  return api.get<Blob>(`/admin/invoices/${id}/pdf`, { responseType: 'blob' }).then((r) => r.data);
}

export function pdfName(number: string): string {
  return `invoice-${number}.pdf`;
}

export async function previewInvoice(id: string, number: string): Promise<void> {
  const popup = window.open('', '_blank');
  try {
    const pdf = await fetchPdf(id);
    if (popup) {
      const url = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }));
      popup.location.href = url;
      window.setTimeout(() => URL.revokeObjectURL(url), PREVIEW_URL_LIFETIME_MS);
    } else {
      downloadBlob(pdf, pdfName(number));
    }
  } catch (error) {
    popup?.close();
    toast.show({ title: extractApiError(error, 'Could not open the invoice preview'), tone: 'error' });
  }
}

export async function downloadInvoice(id: string, number: string): Promise<void> {
  try {
    downloadBlob(await fetchPdf(id), pdfName(number));
  } catch (error) {
    toast.show({ title: extractApiError(error, 'Could not download the invoice'), tone: 'error' });
  }
}
