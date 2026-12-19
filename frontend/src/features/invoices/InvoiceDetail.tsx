import type { InvoiceResponse, InvoiceStatus } from '../../api/types';
import { Button } from '../../shared/ui/Button';
import { DateText } from '../../shared/ui/values/DateText';
import { Money } from '../../shared/ui/values/Money';
import { StatusBadge } from '../../shared/ui/values/StatusBadge';
import { invoiceTotals, validInvoiceTransitions } from '../../utils/invoiceMath';
import styles from './InvoiceDetail.module.css';

export const MOVE_LABEL: Record<InvoiceStatus, string> = {
  draft: 'Back to draft',
  sent: 'Mark as sent',
  paid: 'Mark as paid',
  void: 'Void',
};

export interface InvoiceDetailProps {
  invoice: InvoiceResponse;
  isDesk: boolean;
  onMove: (status: InvoiceStatus) => void;
  showMoves?: boolean;
}

function num(value: number): string {
  return value.toLocaleString('en-US');
}

function BilledTo({ invoice }: { invoice: InvoiceResponse }) {
  const lines = [
    invoice.billed_to_name,
    invoice.billed_to_role,
    invoice.billed_to_addr1,
    invoice.billed_to_addr2,
    invoice.billed_to_pin ? `PIN ${invoice.billed_to_pin}` : '',
    invoice.billed_to_email,
    invoice.billed_to_phone,
  ].filter((line) => line.trim() !== '');
  return (
    <section className={styles.block}>
      <h3 className={styles.heading}>Billed to</h3>
      <address className={styles.address}>
        {lines.map((line, index) => (
          <span key={`${index}-${line}`} data-first={index === 0 ? '' : undefined}>
            {line}
          </span>
        ))}
      </address>
    </section>
  );
}

export function InvoiceDetail({ invoice, isDesk, onMove, showMoves = true }: InvoiceDetailProps) {
  const { subtotal, vat, total } = invoiceTotals(invoice);
  const moves = isDesk && showMoves ? validInvoiceTransitions(invoice.status) : [];
  const recurring = invoice.recurring && invoice.recur_interval;

  return (
    <div className={styles.root}>
      <div className={styles.main}>
        <table className={styles.items}>
          <caption className={styles.heading}>Line items</caption>
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col" data-num="">
                Qty
              </th>
              <th scope="col" data-num="">
                Rate
              </th>
              <th scope="col" data-num="">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((item, index) => (
              <tr key={`${index}-${item.name}`}>
                <td>
                  <span className={styles.itemName}>{item.name}</span>
                  {item.sub && <span className={styles.itemSub}>{item.sub}</span>}
                </td>
                <td data-num="">{num(item.qty)}</td>
                <td data-num="">{num(item.rate)}</td>
                <td data-num="">{num(item.qty * item.rate)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className={styles.sums}>
          {invoice.tax_rate > 0 && (
            <>
              <p className={styles.sumLine}>
                <span>Subtotal</span>
                <span className={styles.figure}>
                  {invoice.currency} {num(subtotal)}
                </span>
              </p>
              <p className={styles.sumLine}>
                <span>VAT {invoice.tax_rate}%</span>
                <span className={styles.figure}>
                  {invoice.currency} {num(vat)}
                </span>
              </p>
            </>
          )}
          <p className={styles.total}>
            <span className={styles.totalLabel}>Total</span>
            <Money amount={total} currency={invoice.currency} size="display" tone={invoice.status === 'void' ? 'struck' : 'default'} />
          </p>
        </div>

        {invoice.notes.length > 0 && (
          <dl className={styles.notes}>
            {invoice.notes.map((note, index) => (
              <div key={`${index}-${note.k}`} className={styles.note}>
                <dt>{note.k}</dt>
                <dd>{note.v}</dd>
              </div>
            ))}
          </dl>
        )}

        {recurring && (
          <p className={styles.recurrence}>
            Recurring {invoice.recur_interval}.
            {invoice.next_recur_date && (
              <>
                {' '}
                Next draft on <DateText value={invoice.next_recur_date} mode="date" />.
              </>
            )}
          </p>
        )}
      </div>

      <div className={styles.side}>
        <section className={styles.block}>
          <h3 className={styles.heading}>Status</h3>
          <StatusBadge kind="invoice" status={invoice.status} size="lg" />
          {moves.length > 0 && (
            <div className={styles.moves}>
              {moves.map((status) => (
                <Button
                  key={status}
                  variant={status === 'void' ? 'danger' : status === 'sent' || status === 'paid' ? 'primary' : 'secondary'}
                  onClick={() => onMove(status)}
                >
                  {MOVE_LABEL[status]}
                </Button>
              ))}
            </div>
          )}
        </section>
        <BilledTo invoice={invoice} />
      </div>
    </div>
  );
}
