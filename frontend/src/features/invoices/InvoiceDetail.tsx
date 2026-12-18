import type { InvoiceResponse } from '../../api/types';
import { Button } from '../../shared/ui/Button';
import { Money } from '../../shared/ui/values/Money';
import { DateText } from '../../shared/ui/values/DateText';
import { StatusBadge } from '../../shared/ui/values/StatusBadge';
import { invoiceTotals } from './money';
import styles from './InvoiceDetail.module.css';

export interface InvoiceDetailProps {
  invoice: InvoiceResponse;
  isDesk: boolean;
  onMarkSent: () => void;
  onRequestPaid: () => void;
  onBackToDraft: () => void;
  onRequestVoid: () => void;
  onEdit: () => void;
  onRecurrence: () => void;
  onPreview: () => void;
  onDownload: () => void;
}

export function InvoiceDetail({
  invoice,
  isDesk,
  onMarkSent,
  onRequestPaid,
  onBackToDraft,
  onRequestVoid,
  onEdit,
  onRecurrence,
  onPreview,
  onDownload,
}: InvoiceDetailProps) {
  const { subtotal, vat, grandTotal } = invoiceTotals(invoice);
  const { status } = invoice;
  const billed = [
    invoice.billed_to_name,
    invoice.billed_to_role,
    invoice.billed_to_addr1,
    invoice.billed_to_addr2,
    invoice.billed_to_pin && `PIN ${invoice.billed_to_pin}`,
    invoice.billed_to_email,
    invoice.billed_to_phone,
  ].filter(Boolean);

  return (
    <div className={styles.root}>
      <header className={styles.header}>
        <div className={styles.headline}>
          <h2 className={styles.number}>{invoice.number}</h2>
          <StatusBadge kind="invoice" status={status} />
        </div>
        <Money amount={grandTotal} currency={invoice.currency} size="display" tone={status === 'void' ? 'struck' : 'default'} />
        <p className={styles.dates}>
          Issued <DateText value={invoice.issued_date} mode="date" />, due <DateText value={invoice.due_date} mode="date" />
        </p>
      </header>

      <div className={styles.actions} role="group" aria-label="Invoice actions">
        {isDesk && status === 'draft' && (
          <Button variant="primary" size="sm" onClick={onMarkSent}>
            Mark as sent
          </Button>
        )}
        {isDesk && status === 'sent' && (
          <Button variant="primary" size="sm" onClick={onRequestPaid}>
            Mark as paid
          </Button>
        )}
        {isDesk && status === 'sent' && (
          <Button size="sm" onClick={onBackToDraft}>
            Back to draft
          </Button>
        )}
        {isDesk && status === 'draft' && (
          <Button size="sm" onClick={onEdit}>
            Edit
          </Button>
        )}
        {isDesk && (status === 'sent' || status === 'paid') && invoice.recurring && (
          <Button size="sm" onClick={onRecurrence}>
            Recurrence
          </Button>
        )}
        <Button size="sm" onClick={onPreview}>
          Preview
        </Button>
        <Button size="sm" onClick={onDownload}>
          Download
        </Button>
        {isDesk && (status === 'sent' || status === 'paid') && (
          <Button variant="danger" size="sm" onClick={onRequestVoid}>
            Void
          </Button>
        )}
      </div>

      <section aria-label="Line items" className={styles.section}>
        <table className={styles.items}>
          <thead>
            <tr>
              <th scope="col">Item</th>
              <th scope="col" data-align="end">Qty</th>
              <th scope="col" data-align="end">Rate</th>
              <th scope="col" data-align="end">Amount</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((item, i) => (
              <tr key={i}>
                <td>
                  {item.name}
                  {item.sub && <span className={styles.sub}>{item.sub}</span>}
                </td>
                <td data-align="end">{item.qty}</td>
                <td data-align="end">{item.rate.toLocaleString('en-US')}</td>
                <td data-align="end">{(item.qty * item.rate).toLocaleString('en-US')}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className={styles.totals}>
          {invoice.tax_rate > 0 && (
            <>
              <div>
                <dt>Subtotal</dt>
                <dd>{subtotal.toLocaleString('en-US')}</dd>
              </div>
              <div>
                <dt>VAT ({invoice.tax_rate}%)</dt>
                <dd>{vat.toLocaleString('en-US')}</dd>
              </div>
            </>
          )}
          <div data-total="">
            <dt>Total {invoice.currency}</dt>
            <dd>{grandTotal.toLocaleString('en-US')}</dd>
          </div>
        </dl>
      </section>

      {billed.length > 0 && (
        <section aria-label="Billed to" className={styles.section}>
          <h3 className={styles.label}>Billed to</h3>
          <p className={styles.billed}>
            {billed.map((line, i) => (
              <span key={i}>{line}</span>
            ))}
          </p>
        </section>
      )}

      {invoice.notes.length > 0 && (
        <section aria-label="Notes" className={styles.section}>
          <h3 className={styles.label}>Notes</h3>
          <dl className={styles.notes}>
            {invoice.notes.map((note, i) => (
              <div key={i}>
                <dt>{note.k}</dt>
                <dd>{note.v}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {invoice.recurring && invoice.next_recur_date && (
        <p className={styles.recurring}>
          Recurring {invoice.recur_interval}. Next draft on <DateText value={invoice.next_recur_date} mode="date" />
        </p>
      )}
    </div>
  );
}
