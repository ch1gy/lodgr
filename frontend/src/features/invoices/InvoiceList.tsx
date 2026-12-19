import { useState, type ReactNode } from 'react';
import { Download, ExternalLink } from 'lucide-react';
import type { InvoiceResponse } from '../../api/types';
import { Button } from '../../shared/ui/Button';
import { Drawer } from '../../shared/ui/Drawer';
import { Money } from '../../shared/ui/values/Money';
import { StatusBadge } from '../../shared/ui/values/StatusBadge';
import { Skeleton } from '../../shared/ui/Skeleton';
import { invoiceTotals, validInvoiceTransitions } from '../../utils/invoiceMath';
import { InvoiceDetail } from './InvoiceDetail';
import { MOVE_LABEL } from './moveLabel';
import type { InvoiceActions } from './invoiceActions';
import styles from './InvoiceList.module.css';

export interface InvoiceListProps {
  invoices: InvoiceResponse[];
  isDesk: boolean;
  clientName: (invoice: InvoiceResponse) => string;
  actions: InvoiceActions;
  loading: boolean;
  error?: ReactNode;
  empty: ReactNode;
}

export function InvoiceList({ invoices, isDesk, clientName, actions, loading, error, empty }: InvoiceListProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const open = invoices.find((inv) => inv.id === openId) ?? null;

  if (error) return <>{error}</>;
  if (loading) {
    return (
      <div role="status" aria-label="Loading invoices" className={styles.list}>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={styles.skeleton} aria-hidden="true">
            <Skeleton width="space-12" height="space-4" />
            <Skeleton width="space-11" height="space-4" />
          </div>
        ))}
      </div>
    );
  }
  if (invoices.length === 0) return <>{empty}</>;

  const moves = open && isDesk ? validInvoiceTransitions(open.status) : [];

  return (
    <>
      <ul className={styles.list} aria-label="Invoices">
        {invoices.map((inv) => (
          <li key={inv.id} className={styles.item}>
            <button type="button" className={styles.row} onClick={() => setOpenId(inv.id)}>
              <span className={styles.top}>
                <span className={styles.number}>{inv.number}</span>
                <StatusBadge kind="invoice" status={inv.status} />
              </span>
              <span className={styles.bottom}>
                <span className={styles.client}>{clientName(inv)}</span>
                <Money
                  amount={invoiceTotals(inv).total}
                  currency={inv.currency}
                  size="md"
                  tone={inv.status === 'void' ? 'struck' : 'default'}
                />
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Drawer
        title={open ? `Invoice ${open.number}` : 'Invoice'}
        side="bottom"
        open={open !== null}
        onOpenChange={(next) => {
          if (!next) setOpenId(null);
        }}
        footer={
          open && (
            <div className={styles.footer}>
              <Button variant="secondary" size="sm" icon={ExternalLink} onClick={() => actions.preview(open)}>
                Preview
              </Button>
              <Button variant="secondary" size="sm" icon={Download} onClick={() => actions.download(open)}>
                Download
              </Button>
              {moves.map((status) => (
                <Button
                  key={status}
                  size="sm"
                  variant={status === 'void' ? 'danger' : status === 'draft' ? 'secondary' : 'primary'}
                  onClick={() => actions.move(open, status)}
                >
                  {MOVE_LABEL[status]}
                </Button>
              ))}
            </div>
          )
        }
      >
        {open && <InvoiceDetail invoice={open} isDesk={isDesk} showMoves={false} onMove={(status) => actions.move(open, status)} />}
      </Drawer>
    </>
  );
}
