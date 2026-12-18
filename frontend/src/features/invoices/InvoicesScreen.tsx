import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight, Plus } from 'lucide-react';
import { admin } from '../../api/admin';
import type { InvoiceResponse, InvoiceStatus, UpdateInvoicePayload } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { mobileQuery } from '../../shared/breakpoints';
import { CreateInvoiceModal, EditInvoiceModal, RecurrenceModal } from '../../shared/legacy/modals';
import { useMediaQuery } from '../../shared/useMediaQuery';
import {
  Button,
  ConfirmDialog,
  DataTable,
  type DataTableColumn,
  DateText,
  Drawer,
  EmptyState,
  ErrorState,
  FilterBar,
  Money,
  MoneyByCurrency,
  Segmented,
  Skeleton,
  StatusBadge,
  toast,
} from '../../shared/ui';
import { extractApiError, localDateString } from '../../utils/format';
import { invoiceAmounts, isOverdue, totalsByCurrency } from '../../utils/invoiceMath';
import {
  INVOICE_FILTER_LABEL,
  INVOICE_FILTERS,
  countInvoices,
  visibleInvoices,
  type InvoiceFilter,
  type InvoiceSort,
} from './invoiceList';
import { downloadInvoice, previewInvoice } from './invoiceFiles';
import { InvoiceSheet, type SheetActions } from './InvoiceSheet';
import styles from './InvoicesScreen.module.css';

type Pending = { kind: 'void' | 'paid' | 'delete'; invoice: InvoiceResponse } | null;

const SORT_OPTIONS = [
  { value: 'date', label: 'By date' },
  { value: 'sub_client', label: 'By sub-client' },
];

export function InvoicesScreen() {
  const qc = useQueryClient();
  const { isDesk } = useAuth();
  const mobile = useMediaQuery(mobileQuery);
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState<InvoiceFilter>('all');
  const [sort, setSort] = useState<InvoiceSort>('date');
  const [pending, setPending] = useState<Pending>(null);
  const [editing, setEditing] = useState<InvoiceResponse | null>(null);
  const [recurring, setRecurring] = useState<InvoiceResponse | null>(null);
  const [drawerId, setDrawerId] = useState<string | null>(null);

  const createOpen = isDesk && params.get('new') === '1';
  const setCreate = useCallback(
    (open: boolean) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (open) next.set('new', '1');
          else next.delete('new');
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );

  const invoicesQ = useQuery({ queryKey: ['invoices'], queryFn: () => admin.listInvoices() });
  const clientsQ = useQuery({ queryKey: ['clients'], queryFn: () => admin.listClients(), enabled: isDesk });
  const profileQ = useQuery({
    queryKey: ['desk-profile'],
    queryFn: () => admin.getDeskProfile(),
    enabled: isDesk,
    staleTime: 5 * 60_000,
    retry: false,
  });

  const invoices = useMemo(() => invoicesQ.data ?? [], [invoicesQ.data]);
  const clients = useMemo(() => clientsQ.data ?? [], [clientsQ.data]);
  const today = localDateString(new Date());
  const counts = useMemo(() => countInvoices(invoices), [invoices]);
  const totals = useMemo(() => totalsByCurrency(invoices, today), [invoices, today]);
  const rows = useMemo(() => visibleInvoices(invoices, filter, sort), [invoices, filter, sort]);

  const clientName = useCallback(
    (inv: InvoiceResponse): string => {
      if (!isDesk) return inv.billed_to_name || 'You';
      if (!inv.client_id) return `${inv.billed_to_name || 'Unknown'} (former client)`;
      return clients.find((c) => c.id === inv.client_id)?.name ?? `Client ${inv.client_id.slice(0, 8)}`;
    },
    [isDesk, clients],
  );

  const status = useMutation({
    mutationFn: ({ id, next }: { id: string; next: InvoiceStatus }) =>
      admin.updateInvoice(id, { status: next } as UpdateInvoicePayload),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['invoices'] }),
    onError: (e) => toast.show({ title: extractApiError(e, 'Could not change the invoice status'), tone: 'error' }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => admin.deleteInvoice(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['invoices'] }),
    onError: (e) => toast.show({ title: extractApiError(e, 'Could not delete the invoice'), tone: 'error' }),
  });

  const actionsFor = useCallback(
    (inv: InvoiceResponse): SheetActions => {
      const leave = (fn: () => void) => () => {
        setDrawerId(null);
        fn();
      };
      return {
        preview: () => void previewInvoice(inv.id, inv.number),
        download: () => void downloadInvoice(inv.id, inv.number),
        move: (next) => {
          if (next === 'void') leave(() => setPending({ kind: 'void', invoice: inv }))();
          else if (next === 'paid') leave(() => setPending({ kind: 'paid', invoice: inv }))();
          else status.mutate({ id: inv.id, next });
        },
        edit: leave(() => setEditing(inv)),
        recurrence: leave(() => setRecurring(inv)),
        remove: leave(() => setPending({ kind: 'delete', invoice: inv })),
      };
    },
    [status],
  );

  const sheetFor = (inv: InvoiceResponse, compact: boolean) => (
    <InvoiceSheet
      invoice={inv}
      clientName={clientName(inv)}
      from={profileQ.data ?? null}
      isDesk={isDesk}
      actions={actionsFor(inv)}
      compact={compact}
    />
  );

  const columns = useMemo<DataTableColumn<InvoiceResponse>[]>(
    () => [
      {
        id: 'invoice',
        header: 'Invoice',
        align: 'start',
        width: 'auto',
        cell: (inv) => (
          <span className={styles.ident}>
            <span className={styles.number}>
              {inv.number}
              {inv.kra_number && <span className={styles.kra}>{inv.kra_number}</span>}
            </span>
            <span className={styles.sub}>
              {clientName(inv)}
              {inv.sub_client_name && ` / ${inv.sub_client_name}`}
            </span>
          </span>
        ),
      },
      {
        id: 'issued',
        header: 'Issued',
        align: 'start',
        width: 'var(--col-date)',
        cell: (inv) => <DateText value={inv.issued_date} mode="date" />,
      },
      {
        id: 'due',
        header: 'Due',
        align: 'start',
        width: 'var(--col-date)',
        cell: (inv) => (
          <span className={styles.due} data-overdue={isOverdue(inv, today) ? '' : undefined}>
            <DateText value={inv.due_date} mode="date" />
            {isOverdue(inv, today) && <span className={styles.overdue}>Overdue</span>}
          </span>
        ),
      },
      {
        id: 'status',
        header: 'Status',
        align: 'start',
        width: 'var(--col-date)',
        cell: (inv) => (
          <span data-testid="invoice-status">
            <StatusBadge kind="invoice" status={inv.status} />
          </span>
        ),
      },
      {
        id: 'amount',
        header: 'Amount',
        align: 'end',
        width: 'var(--col-amount)',
        cell: (inv) => (
          <span data-testid="invoice-amount">
            <Money
              amount={invoiceAmounts(inv).total}
              currency={inv.currency}
              size="md"
              tone={inv.status === 'void' ? 'struck' : 'default'}
            />
          </span>
        ),
      },
      { id: 'expand', header: 'Expand', align: 'end', width: 'var(--col-toggle)', cell: () => null },
    ],
    [clientName, today],
  );

  const pendingCopy = pending && {
    void: {
      title: `Void ${pending.invoice.number}?`,
      body: 'A void invoice stays on record but can no longer be edited, sent or paid. This cannot be undone.',
      confirm: 'Void invoice',
      danger: true,
    },
    paid: {
      title: `Mark ${pending.invoice.number} as paid?`,
      body: 'Payment is recorded on the invoice and the client sees it as paid. There is no undo.',
      confirm: 'Mark as paid',
      danger: false,
    },
    delete: {
      title: `Delete draft ${pending.invoice.number}?`,
      body: 'The draft is removed for good. This cannot be undone.',
      confirm: 'Delete draft',
      danger: true,
    },
  }[pending.kind];

  const emptyNode = () => {
    if (filter !== 'all') {
      return (
        <EmptyState
          title={`No ${filter} invoices.`}
          body="Try a different filter."
          action={<Button onClick={() => setFilter('all')}>Show all invoices</Button>}
        />
      );
    }
    return isDesk ? (
      <EmptyState
        title="No invoices yet."
        body="Create the first one when work is ready to bill."
        action={
          <Button variant="primary" icon={Plus} onClick={() => setCreate(true)}>
            New invoice
          </Button>
        }
      />
    ) : (
      <EmptyState title="No invoices yet." body="Invoices from the desk will appear here." />
    );
  };

  const errorNode = invoicesQ.isError ? (
    <ErrorState
      title="Couldn't load invoices."
      body={extractApiError(invoicesQ.error, 'Network error. Try again.')}
      onRetry={() => void invoicesQ.refetch()}
    />
  ) : undefined;

  const drawerInvoice = invoices.find((i) => i.id === drawerId) ?? null;

  return (
    <section className={styles.screen} aria-labelledby="invoices-heading">
      <header className={styles.header}>
        <h1 id="invoices-heading" className={styles.title}>
          Invoices
        </h1>
        {isDesk && (
          <Button variant="primary" size={mobile ? 'sm' : 'md'} icon={Plus} onClick={() => setCreate(true)}>
            New invoice
          </Button>
        )}
      </header>

      <dl className={styles.statement} aria-label="Statement">
        <div className={styles.paid}>
          <dt>Paid to date</dt>
          <dd>{Object.keys(totals.paid).length ? <MoneyByCurrency totals={totals.paid} size="xl" /> : <span className={styles.none}>None yet</span>}</dd>
        </div>
        <div>
          <dt>Outstanding</dt>
          <dd>{Object.keys(totals.outstanding).length ? <MoneyByCurrency totals={totals.outstanding} size="lg" /> : <span className={styles.none}>None</span>}</dd>
        </div>
        <div>
          <dt>Overdue</dt>
          <dd>{Object.keys(totals.overdue).length ? <MoneyByCurrency totals={totals.overdue} size="lg" /> : <span className={styles.none}>None</span>}</dd>
        </div>
      </dl>

      <div className={styles.controls}>
        <FilterBar
          label="Filter by status"
          options={INVOICE_FILTERS.map((value) => ({
            value,
            label: INVOICE_FILTER_LABEL[value],
            count: counts[value],
          }))}
          value={filter}
          onValueChange={(v) => setFilter(v as InvoiceFilter)}
        />
        <Segmented label="Sort invoices" options={SORT_OPTIONS} value={sort} onValueChange={(v) => setSort(v as InvoiceSort)} />
      </div>

      {mobile ? (
        invoicesQ.isLoading ? (
          <div className={styles.mobileList} role="status" aria-label="Loading">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className={styles.mobileRow}>
                <Skeleton width="space-12" height="space-4" />
              </div>
            ))}
          </div>
        ) : errorNode ? (
          errorNode
        ) : rows.length === 0 ? (
          emptyNode()
        ) : (
          <ul className={styles.mobileList} aria-label="Invoices">
            {rows.map((inv) => (
              <li key={inv.id}>
                <button type="button" className={styles.mobileRow} aria-label={`Invoice ${inv.number}`} onClick={() => setDrawerId(inv.id)}>
                  <span className={styles.mobileTop}>
                    <span className={styles.number}>{inv.number}</span>
                    <Money amount={invoiceAmounts(inv).total} currency={inv.currency} size="md" tone={inv.status === 'void' ? 'struck' : 'default'} />
                  </span>
                  <span className={styles.mobileBottom}>
                    <span className={styles.sub}>{clientName(inv)}</span>
                    <StatusBadge kind="invoice" status={inv.status} />
                    <ChevronRight className={styles.chev} aria-hidden="true" />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )
      ) : (
        <div className={styles.table}>
          <DataTable
            caption="Invoices"
            columns={columns}
            rows={rows}
            getRowId={(inv) => inv.id}
            loading={invoicesQ.isLoading}
            error={errorNode}
            empty={emptyNode()}
            expandable={{
              mode: 'inline',
              toggleColumnId: 'expand',
              label: (inv) => `Invoice ${inv.number}`,
              renderDetail: (inv) => sheetFor(inv, false),
            }}
          />
        </div>
      )}

      {mobile && (
        <Drawer
          title={drawerInvoice ? `Invoice ${drawerInvoice.number}` : 'Invoice'}
          side="bottom"
          tall
          open={drawerInvoice !== null}
          onOpenChange={(open) => !open && setDrawerId(null)}
        >
          {drawerInvoice && sheetFor(drawerInvoice, true)}
        </Drawer>
      )}

      {pending && pendingCopy && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setPending(null)}
          title={pendingCopy.title}
          body={pendingCopy.body}
          confirmLabel={pendingCopy.confirm}
          tone={pendingCopy.danger ? 'danger' : 'default'}
          onConfirm={async () => {
            try {
              if (pending.kind === 'delete') await remove.mutateAsync(pending.invoice.id);
              else await status.mutateAsync({ id: pending.invoice.id, next: pending.kind === 'void' ? 'void' : 'paid' });
            } catch {
              return;
            }
          }}
        />
      )}

      {createOpen && <CreateInvoiceModal clients={clients} onClose={() => setCreate(false)} />}
      {editing && <EditInvoiceModal invoice={editing} onClose={() => setEditing(null)} />}
      {recurring && <RecurrenceModal invoice={recurring} onClose={() => setRecurring(null)} />}
    </section>
  );
}
