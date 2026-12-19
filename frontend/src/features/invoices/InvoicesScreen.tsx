import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Download, Eye, Plus } from 'lucide-react';
import { admin } from '../../api/admin';
import type { Client, InvoiceResponse, InvoiceStatus } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { CreateInvoiceModal, EditInvoiceModal, RecurrenceModal } from '../../components/InvoiceModals';
import { mobileQuery } from '../../shared/breakpoints';
import { useMediaQuery } from '../../shared/useMediaQuery';
import { Button } from '../../shared/ui/Button';
import { ConfirmDialog } from '../../shared/ui/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../../shared/ui/DataTable';
import { Drawer } from '../../shared/ui/Drawer';
import { EmptyState } from '../../shared/ui/EmptyState';
import { ErrorState } from '../../shared/ui/ErrorState';
import { FilterBar } from '../../shared/ui/FilterBar';
import { IconButton } from '../../shared/ui/IconButton';
import { Menu, type MenuEntry } from '../../shared/ui/Menu';
import { Segmented } from '../../shared/ui/Segmented';
import { Skeleton } from '../../shared/ui/Skeleton';
import { DateText } from '../../shared/ui/values/DateText';
import { Money, MoneyByCurrency } from '../../shared/ui/values/Money';
import { StatusBadge, StatusShape } from '../../shared/ui/values/StatusBadge';
import { localDateString } from '../../utils/format';
import { InvoiceDetail } from './InvoiceDetail';
import { invoiceStats, invoiceTotals } from './money';
import { useInvoiceActions } from './useInvoiceActions';
import styles from './InvoicesScreen.module.css';

type Filter = InvoiceStatus | 'all';
type SortBy = 'date' | 'sub_client';
type Confirm = { kind: 'delete' | 'void' | 'paid'; invoice: InvoiceResponse } | null;

const FILTER_LABEL: Record<Filter, string> = { all: 'All', draft: 'Draft', sent: 'Sent', paid: 'Paid', void: 'Void' };
const FILTERS: Filter[] = ['all', 'draft', 'sent', 'paid', 'void'];
const WIDE_QUERY = '(min-width: 1680px)';

function Totals({ totals, unknown }: { totals: Record<string, number>; unknown: boolean }) {
  if (unknown) return <span className={styles.zero}>-</span>;
  return Object.keys(totals).length === 0 ? <span className={styles.zero}>0</span> : <MoneyByCurrency totals={totals} size="lg" />;
}

export function InvoicesScreen() {
  const { isDesk } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const mobile = useMediaQuery(mobileQuery);
  const wide = useMediaQuery(WIDE_QUERY);
  const actions = useInvoiceActions();

  const [filter, setFilter] = useState<Filter>('all');
  const [sortBy, setSortBy] = useState<SortBy>('date');
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<InvoiceResponse | null>(null);
  const [recurrence, setRecurrence] = useState<InvoiceResponse | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [drawerId, setDrawerId] = useState<string | null>(null);

  const [initial] = useState(() => (location.state as { openInvoice?: string } | null)?.openInvoice);

  useEffect(() => {
    const state = location.state as { create?: string; openInvoice?: string } | null;
    if (state?.create === 'invoice' && isDesk) setCreateOpen(true);
    if (state?.create || state?.openInvoice) navigate(location.pathname, { replace: true, state: null });
  }, [location.state, location.pathname, navigate, isDesk]);

  const invoicesQ = useQuery({ queryKey: ['invoices'], queryFn: () => admin.listInvoices() });
  const clientsQ = useQuery({ queryKey: ['clients'], queryFn: () => admin.listClients(), enabled: isDesk });

  const invoices = useMemo<InvoiceResponse[]>(() => invoicesQ.data ?? [], [invoicesQ.data]);
  const clients = useMemo<Client[]>(() => clientsQ.data ?? [], [clientsQ.data]);
  const clientMap = useMemo(() => new Map(clients.map((c) => [c.id, c.name])), [clients]);

  const clientName = (invoice: InvoiceResponse): string => {
    if (!isDesk) return invoice.billed_to_name || 'You';
    if (invoice.client_id) return clientMap.get(invoice.client_id) ?? invoice.client_id.slice(0, 8);
    return `${invoice.billed_to_name || 'Unknown'} (former client)`;
  };

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: invoices.length, draft: 0, sent: 0, paid: 0, void: 0 };
    for (const inv of invoices) c[inv.status]++;
    return c;
  }, [invoices]);

  const visible = useMemo(() => {
    const filtered = filter === 'all' ? invoices : invoices.filter((inv) => inv.status === filter);
    if (sortBy !== 'sub_client') return filtered;
    return [...filtered].sort((a, b) => (a.sub_client_name ?? '\uffff').localeCompare(b.sub_client_name ?? '\uffff'));
  }, [invoices, filter, sortBy]);

  const today = localDateString(new Date());
  const stats = useMemo(() => invoiceStats(invoices, today), [invoices, today]);
  const noData = invoicesQ.isLoading || invoicesQ.isError;
  const overdueCount = Object.keys(stats.overdue).length;

  const columns = ((): DataTableColumn<InvoiceResponse>[] => {
    const cols: DataTableColumn<InvoiceResponse>[] = [
      { id: 'expand', header: '', width: '36px', align: 'start', cell: () => null },
      {
        id: 'number',
        header: 'Number',
        width: '100px',
        align: 'start',
        cell: (inv) => <span className={styles.number}>{inv.number}</span>,
      },
      {
        id: 'client',
        header: 'Client',
        width: 'auto',
        align: 'start',
        cell: (inv) => (
          <span className={styles.client}>
            {clientName(inv)}
            {inv.sub_client_name && <span className={styles.sub}>{inv.sub_client_name}</span>}
          </span>
        ),
      },
    ];
    if (wide) {
      cols.push({
        id: 'issued',
        header: 'Issued',
        width: '104px',
        align: 'start',
        cell: (inv) => <DateText value={inv.issued_date} mode="date" />,
      });
    }
    cols.push(
      { id: 'due', header: 'Due', width: '96px', align: 'start', cell: (inv) => <DateText value={inv.due_date} mode="date" /> },
      {
        id: 'status',
        header: 'Status',
        width: '104px',
        align: 'start',
        cell: (inv) => (
          <span data-testid="invoice-status">
            <StatusBadge kind="invoice" status={inv.status} />
          </span>
        ),
      },
      {
        id: 'amount',
        header: 'Amount',
        width: '136px',
        align: 'end',
        cell: (inv) => (
          <span data-testid="invoice-amount">
            <Money amount={invoiceTotals(inv).grandTotal} currency={inv.currency} size="sm" tone={inv.status === 'void' ? 'struck' : 'default'} />
          </span>
        ),
      },
      {
        id: 'actions',
        header: 'Actions',
        width: '96px',
        align: 'end',
        cell: (inv) => (
          <span className={styles.rowActions}>
            <IconButton icon={Eye} label={`Preview ${inv.number}`} size="sm" onClick={() => void actions.preview(inv)} />
            <IconButton icon={Download} label={`Download ${inv.number}`} size="sm" onClick={() => void actions.download(inv)} />
            {isDesk && rowMenu(inv)}
          </span>
        ),
      },
    );
    return cols;
  })();

  function rowMenu(invoice: InvoiceResponse) {
    const items: MenuEntry[] = [];
    if (invoice.status === 'draft') items.push({ label: 'Edit', onSelect: () => setEditing(invoice) });
    if ((invoice.status === 'sent' || invoice.status === 'paid') && invoice.recurring) {
      items.push({ label: 'Recurrence', onSelect: () => setRecurrence(invoice) });
    }
    if (invoice.status === 'draft') {
      items.push({ label: 'Delete draft', tone: 'danger' as const, onSelect: () => setConfirm({ kind: 'delete', invoice }) });
    }
    if (invoice.status === 'sent' || invoice.status === 'paid') {
      items.push({ label: 'Void', tone: 'danger' as const, onSelect: () => setConfirm({ kind: 'void', invoice }) });
    }
    if (items.length === 0) return null;
    return <Menu label={`More actions for ${invoice.number}`} size="sm" items={items} />;
  }

  const detail = (invoice: InvoiceResponse) => (
    <InvoiceDetail
      invoice={invoice}
      isDesk={isDesk}
      onMarkSent={() => actions.setStatus.mutate({ id: invoice.id, status: 'sent' })}
      onRequestPaid={() => setConfirm({ kind: 'paid', invoice })}
      onBackToDraft={() => actions.setStatus.mutate({ id: invoice.id, status: 'draft' })}
      onRequestVoid={() => setConfirm({ kind: 'void', invoice })}
      onEdit={() => {
        setDrawerId(null);
        setEditing(invoice);
      }}
      onRecurrence={() => {
        setDrawerId(null);
        setRecurrence(invoice);
      }}
      onPreview={() => void actions.preview(invoice)}
      onDownload={() => void actions.download(invoice)}
    />
  );

  const emptyState =
    filter !== 'all' ? (
      <EmptyState
        title={`No ${FILTER_LABEL[filter].toLowerCase()} invoices.`}
        action={
          <Button variant="ghost" onClick={() => setFilter('all')}>
            Show all invoices
          </Button>
        }
      />
    ) : isDesk ? (
      <EmptyState
        title="No invoices yet."
        action={
          <Button variant="primary" icon={Plus} onClick={() => setCreateOpen(true)}>
            New invoice
          </Button>
        }
      />
    ) : (
      <EmptyState title="No invoices yet." body="Invoices from the desk show up here." />
    );

  const errorState = (
    <ErrorState title="Couldn't load invoices." body="Check your connection, then try again." onRetry={() => void invoicesQ.refetch()} />
  );

  const drawerInvoice = drawerId ? invoices.find((i) => i.id === drawerId) : undefined;

  let list: React.ReactNode;
  if (mobile) {
    if (invoicesQ.isLoading) {
      list = (
        <ul className={styles.cards} aria-hidden="true">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className={styles.card}>
              <Skeleton width="space-12" height="space-5" />
            </li>
          ))}
        </ul>
      );
    } else if (invoicesQ.isError) list = errorState;
    else if (visible.length === 0) list = emptyState;
    else {
      list = (
        <ul className={styles.cards} aria-label="Invoices">
          {visible.map((inv) => (
            <li key={inv.id}>
              <button type="button" className={styles.card} onClick={() => setDrawerId(inv.id)} aria-label={`Open ${inv.number}`}>
                <StatusShape kind="invoice" status={inv.status} />
                <span className={styles.cardMain}>
                  <span className={styles.number}>{inv.number}</span>
                  <span className={styles.cardClient}>{clientName(inv)}</span>
                </span>
                <span className={styles.cardEnd}>
                  <Money amount={invoiceTotals(inv).grandTotal} currency={inv.currency} size="sm" tone={inv.status === 'void' ? 'struck' : 'default'} />
                  <span className={styles.cardDue}>
                    Due <DateText value={inv.due_date} mode="date" />
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      );
    }
  } else {
    list = (
      <DataTable
        caption="Invoices"
        columns={columns}
        rows={visible}
        getRowId={(inv) => inv.id}
        loading={invoicesQ.isLoading}
        error={invoicesQ.isError ? errorState : undefined}
        empty={emptyState}
        expandable={{
          mode: 'panel',
          label: (inv) => `Expand ${inv.number}`,
          panelLabel: (inv) => `Invoice ${inv.number}`,
          defaultExpandedId: initial,
          renderDetail: detail,
        }}
      />
    );
  }

  return (
    <div className={styles.root}>
      <header className={styles.header}>
        <h1 className={styles.title}>Invoices</h1>
        <dl className={styles.stats}>
          <div className={styles.stat}>
            <dt>Outstanding</dt>
            <dd>
              <Totals totals={stats.outstanding} unknown={noData} />
            </dd>
          </div>
          <div className={styles.stat} data-danger={overdueCount > 0 ? '' : undefined}>
            <dt>Overdue</dt>
            <dd>
              <Totals totals={stats.overdue} unknown={noData} />
            </dd>
          </div>
          <div className={styles.stat}>
            <dt>Paid to date</dt>
            <dd>
              <Totals totals={stats.paid} unknown={noData} />
            </dd>
          </div>
        </dl>
      </header>

      <div className={styles.tools}>
        <FilterBar
          label="Status"
          value={filter}
          onValueChange={(v) => setFilter(v as Filter)}
          options={FILTERS.map((f) => ({ value: f, label: FILTER_LABEL[f], count: counts[f] }))}
        />
        <span className={styles.spacer} />
        <Segmented
          label="Sort"
          value={sortBy}
          onValueChange={(v) => setSortBy(v as SortBy)}
          options={[
            { value: 'date', label: 'By date' },
            { value: 'sub_client', label: 'By sub-client' },
          ]}
        />
        {isDesk && (
          <Button variant="primary" size="sm" icon={Plus} onClick={() => setCreateOpen(true)}>
            New invoice
          </Button>
        )}
      </div>

      <div className={styles.table}>{list}</div>

      {mobile && (
        <Drawer
          title={drawerInvoice ? `Invoice ${drawerInvoice.number}` : 'Invoice'}
          side="bottom"
          open={drawerId !== null && drawerInvoice !== undefined}
          onOpenChange={(open) => !open && setDrawerId(null)}
        >
          {drawerInvoice && detail(drawerInvoice)}
        </Drawer>
      )}

      {createOpen && <CreateInvoiceModal clients={clients} onClose={() => setCreateOpen(false)} />}
      {editing && <EditInvoiceModal invoice={editing} onClose={() => setEditing(null)} />}
      {recurrence && <RecurrenceModal invoice={recurrence} onClose={() => setRecurrence(null)} />}

      <ConfirmDialog
        title="Delete this invoice?"
        body="This cannot be undone."
        confirmLabel="Delete"
        tone="danger"
        open={confirm?.kind === 'delete'}
        onOpenChange={(open) => !open && setConfirm(null)}
        onConfirm={async () => {
          if (confirm) await actions.remove.mutateAsync(confirm.invoice.id).catch(() => undefined);
        }}
      />
      <ConfirmDialog
        title={`Void ${confirm?.invoice.number ?? 'this invoice'}?`}
        body="A void invoice stays on record but can no longer be edited, sent or paid. This cannot be undone."
        confirmLabel="Void"
        tone="danger"
        open={confirm?.kind === 'void'}
        onOpenChange={(open) => !open && setConfirm(null)}
        onConfirm={async () => {
          if (confirm) await actions.setStatus.mutateAsync({ id: confirm.invoice.id, status: 'void' }).catch(() => undefined);
        }}
      />
      <ConfirmDialog
        title={`Mark ${confirm?.invoice.number ?? 'this invoice'} as paid?`}
        body="A paid invoice can no longer go back to draft or sent. You can still void it."
        confirmLabel="Mark as paid"
        open={confirm?.kind === 'paid'}
        onOpenChange={(open) => !open && setConfirm(null)}
        onConfirm={async () => {
          if (confirm) await actions.setStatus.mutateAsync({ id: confirm.invoice.id, status: 'paid' }).catch(() => undefined);
        }}
      />
    </div>
  );
}
