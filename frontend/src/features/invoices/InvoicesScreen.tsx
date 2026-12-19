import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { admin } from '../../api/admin';
import type { Client, InvoiceResponse, InvoiceStatus, UpdateInvoicePayload } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { mobileQuery } from '../../shared/breakpoints';
import { CreateInvoiceModal, EditInvoiceModal, RecurrenceModal } from '../../shared/legacyModals';
import { AppShell } from '../../shared/shell/AppShell';
import { Button } from '../../shared/ui/Button';
import { ConfirmDialog } from '../../shared/ui/ConfirmDialog';
import { EmptyState } from '../../shared/ui/EmptyState';
import { ErrorState } from '../../shared/ui/ErrorState';
import { FilterBar } from '../../shared/ui/FilterBar';
import { Segmented } from '../../shared/ui/Segmented';
import { toast } from '../../shared/ui/toast';
import { useMediaQuery } from '../../shared/useMediaQuery';
import { extractApiError, localDateString } from '../../utils/format';
import { totalsByCurrency } from '../../utils/invoiceMath';
import { InvoiceList } from './InvoiceList';
import { InvoiceTable } from './InvoiceTable';
import { PaidToDate } from './PaidToDate';
import type { InvoiceActions } from './invoiceActions';
import { downloadInvoice, previewInvoice } from './invoicePdf';
import styles from './InvoicesScreen.module.css';

type StatusFilter = InvoiceStatus | 'all';
type SortKey = 'date' | 'sub_client';

const STATUS_NAME: Record<InvoiceStatus, string> = { draft: 'draft', sent: 'sent', paid: 'paid', void: 'void' };

const SORT_OPTIONS = [
  { value: 'date', label: 'By date' },
  { value: 'sub_client', label: 'By sub-client' },
];

interface Pending {
  kind: 'paid' | 'void' | 'delete';
  invoice: InvoiceResponse;
  opener: HTMLElement | null;
}

function summary(counts: Record<StatusFilter, number>): string {
  const parts = [`${counts.draft} ${counts.draft === 1 ? 'draft' : 'drafts'}`, `${counts.sent} sent`, `${counts.paid} paid`];
  if (counts.void > 0) parts.push(`${counts.void} void`);
  return parts.join(', ');
}

export function InvoicesScreen() {
  const qc = useQueryClient();
  const { isDesk } = useAuth();
  const mobile = useMediaQuery(mobileQuery);
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [sort, setSort] = useState<SortKey>('date');
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<InvoiceResponse | null>(null);
  const [recurrence, setRecurrence] = useState<InvoiceResponse | null>(null);
  const [pending, setPendingState] = useState<Pending | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const setPending = (next: Pending) => {
    setPendingState(next);
    setConfirmOpen(true);
  };

  const invoicesQ = useQuery({ queryKey: ['invoices'], queryFn: () => admin.listInvoices() });
  const clientsQ = useQuery({ queryKey: ['clients'], queryFn: () => admin.listClients(), enabled: isDesk });

  useEffect(() => {
    if (params.get('new') !== '1' || !isDesk) return;
    setCreateOpen(true);
    setParams({}, { replace: true });
  }, [params, setParams, isDesk]);

  const invoices = useMemo<InvoiceResponse[]>(() => invoicesQ.data ?? [], [invoicesQ.data]);
  const clients = useMemo<Client[]>(() => clientsQ.data ?? [], [clientsQ.data]);
  const today = localDateString(new Date());
  const loading = invoicesQ.isLoading;

  const clientName = useMemo(() => {
    const names = new Map(clients.map((c) => [c.id, c.name]));
    return (inv: InvoiceResponse): string => {
      if (!isDesk) return inv.billed_to_name || 'You';
      if (!inv.client_id) return `${inv.billed_to_name || '–'} (former client)`;
      return names.get(inv.client_id) ?? inv.client_id.slice(0, 8);
    };
  }, [clients, isDesk]);

  const counts = useMemo(() => {
    const c: Record<StatusFilter, number> = { all: invoices.length, draft: 0, sent: 0, paid: 0, void: 0 };
    for (const inv of invoices) c[inv.status]++;
    return c;
  }, [invoices]);

  const paid = useMemo(() => totalsByCurrency(invoices, ['paid']), [invoices]);
  const outstanding = useMemo(() => totalsByCurrency(invoices, ['sent']), [invoices]);

  const visible = useMemo(() => {
    const filtered = filter === 'all' ? invoices : invoices.filter((inv) => inv.status === filter);
    if (sort !== 'sub_client') return filtered;
    return [...filtered].sort((a, b) => (a.sub_client_name ?? '\uffff').localeCompare(b.sub_client_name ?? '\uffff'));
  }, [invoices, filter, sort]);

  const statusM = useMutation({
    mutationFn: ({ id, status }: { id: string; status: InvoiceStatus }) =>
      admin.updateInvoice(id, { status } as UpdateInvoicePayload),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['invoices'] }),
    onError: (error) => toast.show({ title: extractApiError(error, 'Could not change the invoice status'), tone: 'error' }),
  });

  const deleteM = useMutation({
    mutationFn: (id: string) => admin.deleteInvoice(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['invoices'] }),
    onError: (error) => toast.show({ title: extractApiError(error, 'Could not delete the invoice'), tone: 'error' }),
  });

  const actions = useMemo<InvoiceActions>(
    () => ({
      preview: (inv) => void previewInvoice(inv.id, inv.number),
      download: (inv) => void downloadInvoice(inv.id, inv.number),
      edit: setEditing,
      recurrence: setRecurrence,
      remove: (invoice, opener = null) => setPending({ kind: 'delete', invoice, opener }),
      move: (invoice, status, opener = null) => {
        if (status === 'void') setPending({ kind: 'void', invoice, opener });
        else if (status === 'paid') setPending({ kind: 'paid', invoice, opener });
        else statusM.mutate({ id: invoice.id, status });
      },
    }),
    [statusM],
  );

  const filterOptions = [
    { value: 'all', label: 'All', count: loading ? undefined : counts.all },
    { value: 'draft', label: 'Draft', count: loading ? undefined : counts.draft },
    { value: 'sent', label: 'Sent', count: loading ? undefined : counts.sent },
    { value: 'paid', label: 'Paid', count: loading ? undefined : counts.paid },
    { value: 'void', label: 'Void', count: loading ? undefined : counts.void },
  ];

  const newInvoice = (
    <Button variant="primary" icon={Plus} onClick={() => setCreateOpen(true)}>
      New invoice
    </Button>
  );

  const error = invoicesQ.isError ? (
    <ErrorState
      title="Couldn't load invoices."
      body="Check your connection, then try again."
      onRetry={() => void invoicesQ.refetch()}
    />
  ) : undefined;

  const empty =
    filter !== 'all' && invoices.length > 0 ? (
      <EmptyState
        title={`No ${STATUS_NAME[filter]} invoices.`}
        action={
          <Button variant="ghost" onClick={() => setFilter('all')}>
            Show all invoices
          </Button>
        }
      />
    ) : isDesk ? (
      <EmptyState title="No invoices yet." action={newInvoice} />
    ) : (
      <EmptyState title="No invoices yet." body="Invoices from the desk show up here." />
    );

  const pendingCopy = pending
    ? pending.kind === 'void'
      ? {
          title: `Void ${pending.invoice.number}?`,
          body: 'A void invoice stays on record but can no longer be edited, sent or paid. This cannot be undone.',
          confirm: 'Void',
          tone: 'danger' as const,
        }
      : pending.kind === 'paid'
        ? {
            title: `Mark ${pending.invoice.number} as paid?`,
            body: 'A paid invoice cannot go back to sent. It can only be voided.',
            confirm: 'Mark as paid',
            tone: 'default' as const,
          }
        : {
            title: `Delete ${pending.invoice.number}?`,
            body: 'This draft is removed for good. This cannot be undone.',
            confirm: 'Delete draft',
            tone: 'danger' as const,
          }
    : null;

  const confirmPending = () => {
    if (!pending) return;
    if (pending.kind === 'delete') deleteM.mutate(pending.invoice.id);
    else statusM.mutate({ id: pending.invoice.id, status: pending.kind });
  };

  return (
    <AppShell>
      <div className={styles.page}>
        <header className={styles.head}>
          <div className={styles.heading}>
            <h1 className={styles.title}>
              Invoices
              {!loading && (
                <span className={styles.total}>
                  {counts.all} {counts.all === 1 ? 'invoice' : 'invoices'}
                </span>
              )}
            </h1>
            <p className={styles.summary}>{loading ? '\u00a0' : summary(counts)}</p>
          </div>
          <PaidToDate paid={paid} outstanding={outstanding} />
        </header>

        <div className={styles.filters}>
          <div className={styles.filterScroll}>
            <FilterBar label="Status" options={filterOptions} value={filter} onValueChange={(v) => setFilter(v as StatusFilter)} />
          </div>
          <span className={styles.spacer} />
          <Segmented label="Sort" options={SORT_OPTIONS} value={sort} onValueChange={(v) => setSort(v as SortKey)} />
          {isDesk && !mobile && newInvoice}
        </div>

        {mobile ? (
          <InvoiceList
            invoices={visible}
            isDesk={isDesk}
            clientName={clientName}
            actions={actions}
            loading={invoicesQ.isLoading}
            error={error}
            empty={empty}
          />
        ) : (
          <InvoiceTable
            invoices={visible}
            isDesk={isDesk}
            today={today}
            clientName={clientName}
            actions={actions}
            loading={invoicesQ.isLoading}
            error={error}
            empty={empty}
          />
        )}
      </div>

      {isDesk && mobile && (
        <Button variant="primary" icon={Plus} className={styles.fab} onClick={() => setCreateOpen(true)}>
          New invoice
        </Button>
      )}

      {createOpen && <CreateInvoiceModal clients={clients} onClose={() => setCreateOpen(false)} />}
      {editing && <EditInvoiceModal invoice={editing} onClose={() => setEditing(null)} />}
      {recurrence && <RecurrenceModal invoice={recurrence} onClose={() => setRecurrence(null)} />}
      {pendingCopy && (
        <ConfirmDialog
          title={pendingCopy.title}
          body={pendingCopy.body}
          confirmLabel={pendingCopy.confirm}
          tone={pendingCopy.tone}
          open={confirmOpen}
          returnFocusTo={pending?.opener}
          onOpenChange={setConfirmOpen}
          onConfirm={confirmPending}
        />
      )}
    </AppShell>
  );
}
