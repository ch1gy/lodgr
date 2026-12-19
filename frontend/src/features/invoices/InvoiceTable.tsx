import { useMemo, type ReactNode } from 'react';
import { Download, ExternalLink } from 'lucide-react';
import type { InvoiceResponse } from '../../api/types';
import { Button } from '../../shared/ui/Button';
import { DataTable } from '../../shared/ui/DataTable';
import type { DataTableColumn } from '../../shared/ui/DataTable';
import { Menu } from '../../shared/ui/Menu';
import { DateText } from '../../shared/ui/values/DateText';
import { Money } from '../../shared/ui/values/Money';
import { StatusBadge } from '../../shared/ui/values/StatusBadge';
import { invoiceTotals, isOverdue } from '../../utils/invoiceMath';
import { InvoiceDetail } from './InvoiceDetail';
import { menuEntries } from './menuEntries';
import type { InvoiceActions } from './invoiceActions';
import styles from './InvoiceTable.module.css';

export interface InvoiceTableProps {
  invoices: InvoiceResponse[];
  isDesk: boolean;
  today: string;
  clientName: (invoice: InvoiceResponse) => string;
  actions: InvoiceActions;
  loading: boolean;
  error?: ReactNode;
  empty: ReactNode;
}

export function InvoiceTable({ invoices, isDesk, today, clientName, actions, loading, error, empty }: InvoiceTableProps) {
  const columns = useMemo<DataTableColumn<InvoiceResponse>[]>(
    () => [
      { id: 'expand', header: 'Details', cell: () => null, align: 'start', width: '2.5rem', hideHeader: true },
      {
        id: 'invoice',
        header: 'Invoice',
        align: 'start',
        width: 'auto',
        cell: (inv) => (
          <span className={styles.invoice}>
            <span className={styles.numberLine}>
              <span className={styles.number}>{inv.number}</span>
              {inv.kra_number && <span className={styles.kra}>{inv.kra_number}</span>}
            </span>
            <span className={styles.client}>
              {clientName(inv)}
              {inv.sub_client_name && <> › {inv.sub_client_name}</>}
            </span>
          </span>
        ),
      },
      {
        id: 'issued',
        header: 'Issued',
        align: 'start',
        width: '7.5rem',
        cell: (inv) => (
          <span className={styles.date}>
            <DateText value={inv.issued_date} mode="date" />
          </span>
        ),
      },
      {
        id: 'due',
        header: 'Due',
        align: 'start',
        width: '7.5rem',
        cell: (inv) => {
          const late = isOverdue(inv, today);
          return (
            <span className={styles.due} data-late={late ? '' : undefined}>
              <span className={styles.date}>
                <DateText value={inv.due_date} mode="date" />
              </span>
              {late && <span className={styles.overdue}>overdue</span>}
            </span>
          );
        },
      },
      {
        id: 'status',
        header: 'Status',
        align: 'start',
        width: '7rem',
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
        width: '10rem',
        cell: (inv) => (
          <span data-testid="invoice-amount">
            <Money
              amount={invoiceTotals(inv).total}
              currency={inv.currency}
              size="md"
              tone={inv.status === 'void' ? 'struck' : 'default'}
            />
          </span>
        ),
      },
      {
        id: 'actions',
        header: 'Actions',
        align: 'end',
        width: '13.5rem',
        hideHeader: true,
        cell: (inv) => {
          const entries = isDesk ? menuEntries(inv, actions) : [];
          return (
            <span className={styles.actions}>
              <Button
                variant="ghost"
                size="sm"
                icon={ExternalLink}
                aria-label={`Preview ${inv.number}`}
                onClick={() => actions.preview(inv)}
              >
                Preview
              </Button>
              <Button
                variant="ghost"
                size="sm"
                icon={Download}
                aria-label={`Download ${inv.number}`}
                onClick={() => actions.download(inv)}
              >
                Download
              </Button>
              <span className={styles.menuSlot}>{entries.length > 0 && <Menu label={`More actions for ${inv.number}`} items={entries} />}</span>
            </span>
          );
        },
      },
    ],
    [actions, clientName, isDesk, today],
  );

  return (
    <DataTable
      caption="Invoices"
      columns={columns}
      rows={invoices}
      getRowId={(inv) => inv.id}
      density="tall"
      expandable={{
        mode: 'inline',
        label: (inv) => `Details for ${inv.number}`,
        renderDetail: (inv) => (
          <section aria-label={`Invoice ${inv.number}`}>
            <InvoiceDetail invoice={inv} isDesk={isDesk} onMove={(status) => actions.move(inv, status)} />
          </section>
        ),
      }}
      loading={loading}
      error={error}
      empty={empty}
    />
  );
}
