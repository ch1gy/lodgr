import { useCallback } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { admin } from '../../api/admin';
import { api } from '../../api/client';
import type { InvoiceResponse, InvoiceStatus, UpdateInvoicePayload } from '../../api/types';
import { toast } from '../../shared/ui/toast';
import { downloadBlob, extractApiError } from '../../utils/format';

const SAVE_AS_REVOKE_MS = 60_000;

async function fetchPdf(id: string): Promise<Blob> {
  const response = await api.get<Blob>(`/admin/invoices/${id}/pdf`, { responseType: 'blob' });
  return response.data;
}

export function useInvoiceActions() {
  const queryClient = useQueryClient();
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['invoices'] });

  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: InvoiceStatus }) =>
      admin.updateInvoice(id, { status } as UpdateInvoicePayload),
    onSuccess: refresh,
    onError: (error) => toast.show({ title: extractApiError(error, 'Could not change the invoice status'), tone: 'error' }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => admin.deleteInvoice(id),
    onSuccess: refresh,
    onError: (error) => toast.show({ title: extractApiError(error, 'Could not delete the invoice'), tone: 'error' }),
  });

  const preview = useCallback(async (invoice: Pick<InvoiceResponse, 'id' | 'number'>) => {
    const win = window.open('', '_blank');
    try {
      const pdf = await fetchPdf(invoice.id);
      const url = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }));
      if (win) {
        win.location.href = url;
        window.setTimeout(() => URL.revokeObjectURL(url), SAVE_AS_REVOKE_MS);
      } else {
        URL.revokeObjectURL(url);
        downloadBlob(pdf, `invoice-${invoice.number}.pdf`);
      }
    } catch (error) {
      win?.close();
      toast.show({ title: extractApiError(error, 'Could not open the invoice preview'), tone: 'error' });
    }
  }, []);

  const download = useCallback(async (invoice: Pick<InvoiceResponse, 'id' | 'number'>) => {
    try {
      downloadBlob(await fetchPdf(invoice.id), `invoice-${invoice.number}.pdf`);
    } catch (error) {
      toast.show({ title: extractApiError(error, 'Could not download the invoice'), tone: 'error' });
    }
  }, []);

  return { setStatus, remove, preview, download };
}
