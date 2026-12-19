import type { InvoiceResponse, InvoiceStatus } from '../../api/types';
import type { DeskProfile } from '../../api/types';
import { Button, DateText, Money, StatusBadge } from '../../shared/ui';
import { invoiceAmounts } from '../../utils/invoiceMath';
import { validTransitionsFor } from '../../utils/invoiceTransitions';
import styles from './InvoiceSheet.module.css';

const MOVE_LABEL: Partial<Record<`${InvoiceStatus}>${InvoiceStatus}`, string>> = {
  'draft>sent': 'Mark as sent',
  'sent>draft': 'Back to draft',
  'sent>paid': 'Mark as paid',
  'sent>void': 'Void',
  'paid>void': 'Void',
};

export interface SheetActions {
  preview: () => void;
  download: () => void;
  move: (status: InvoiceStatus) => void;
  edit: () => void;
  recurrence: () => void;
  remove: () => void;
}

export interface InvoiceSheetProps {
  invoice: InvoiceResponse;
  clientName: string;
  from: DeskProfile | null;
  isDesk: boolean;
  actions: SheetActions;
  compact?: boolean;
}

export function InvoiceSheet({ invoice, clientName, from, isDesk, actions, compact = false }: InvoiceSheetProps) {
  const { subtotal, vat, total } = invoiceAmounts(invoice);
  const moves = isDesk ? validTransitionsFor(invoice.status) : [];
  const canEdit = isDesk && invoice.status === 'draft';
  const canRecur = isDesk && invoice.recurring && (invoice.status === 'sent' || invoice.status === 'paid');

  return (
    <section className={styles.sheet} aria-label={`Invoice ${invoice.number}`} data-compact={compact ? '' : undefined}>
      <div className={styles.parties}>
        {from?.name && (
          <div>
            <h3 className={styles.label}>From</h3>
            <p className={styles.strong}>{from.name}</p>
            {from.tagline && <p className={styles.line}>{from.tagline}</p>}
            {from.city && <p className={styles.line}>{from.city}</p>}
            {from.email && <p className={styles.line}>{from.email}</p>}
            {from.phone && <p className={styles.line}>{from.phone}</p>}
            {from.vat_number && <p className={styles.line}>VAT {from.vat_number}</p>}
          </div>
        )}
        <div>
          <h3 className={styles.label}>To</h3>
          <p className={styles.strong}>{invoice.billed_to_name || clientName}</p>
          {invoice.billed_to_role && <p className={styles.line}>{invoice.billed_to_role}</p>}
          {invoice.billed_to_addr1 && <p className={styles.line}>{invoice.billed_to_addr1}</p>}
          {invoice.billed_to_addr2 && <p className={styles.line}>{invoice.billed_to_addr2}</p>}
          {invoice.billed_to_pin && <p className={styles.line}>PIN {invoice.billed_to_pin}</p>}
          {invoice.billed_to_email && <p className={styles.line}>{invoice.billed_to_email}</p>}
        </div>
      </div>

      <dl className={styles.dates}>
        <div>
          <dt>Issued</dt>
          <dd>
            <DateText value={invoice.issued_date} mode="date" />
          </dd>
        </div>
        <div>
          <dt>Due</dt>
          <dd>
            <DateText value={invoice.due_date} mode="date" />
          </dd>
        </div>
        {invoice.terms && (
          <div>
            <dt>Terms</dt>
            <dd>{invoice.terms}</dd>
          </div>
        )}
        {invoice.kra_number && (
          <div>
            <dt>KRA number</dt>
            <dd>{invoice.kra_number}</dd>
          </div>
        )}
        <div>
          <dt>Status</dt>
          <dd>
            <StatusBadge kind="invoice" status={invoice.status} />
          </dd>
        </div>
      </dl>

      <table className={styles.items}>
        <caption className={styles.hidden}>Line items</caption>
        <thead>
          <tr>
            <th scope="col">Item</th>
            <th scope="col" data-align="end">
              Qty
            </th>
            <th scope="col" data-align="end">
              Rate
            </th>
            <th scope="col" data-align="end">
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          {invoice.items.map((item, i) => (
            <tr key={i}>
              <td>
                <span className={styles.itemName}>{item.name}</span>
                {item.sub && <span className={styles.itemSub}>{item.sub}</span>}
              </td>
              <td data-align="end">{item.qty}</td>
              <td data-align="end">{item.rate.toLocaleString('en-US')}</td>
              <td data-align="end">{(item.qty * item.rate).toLocaleString('en-US')}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className={styles.totals}>
        {invoice.tax_rate > 0 && (
          <dl className={styles.sums}>
            <div>
              <dt>Subtotal</dt>
              <dd>{subtotal.toLocaleString('en-US')}</dd>
            </div>
            <div>
              <dt>VAT {invoice.tax_rate}%</dt>
              <dd>{vat.toLocaleString('en-US')}</dd>
            </div>
          </dl>
        )}
        <div className={styles.total}>
          <span className={styles.label}>Total</span>
          <Money amount={total} currency={invoice.currency} size={compact ? 'xl' : 'display'} />
        </div>
      </div>

      {(invoice.notes.length > 0 || invoice.editor_note || invoice.recurring) && (
        <div className={styles.notes}>
          {invoice.editor_note && <p className={styles.line}>{invoice.editor_note}</p>}
          {invoice.notes.map((n, i) => (
            <p key={i} className={styles.line}>
              <span className={styles.strong}>{n.k}</span> {n.v}
            </p>
          ))}
          {invoice.recurring && invoice.recur_interval && (
            <p className={styles.line}>
              Recurring {invoice.recur_interval}
              {invoice.next_recur_date && (
                <>
                  , next draft on <DateText value={invoice.next_recur_date} mode="date" />
                </>
              )}
            </p>
          )}
        </div>
      )}

      <div className={styles.footer}>
        <Button onClick={actions.preview}>Preview</Button>
        <Button onClick={actions.download}>Download</Button>
        {moves.map((status) => (
          <Button
            key={status}
            variant={status === 'void' ? 'danger' : 'secondary'}
            onClick={() => actions.move(status)}
          >
            {MOVE_LABEL[`${invoice.status}>${status}`] ?? status}
          </Button>
        ))}
        {canEdit && <Button onClick={actions.edit}>Edit</Button>}
        {canRecur && <Button onClick={actions.recurrence}>Recurrence</Button>}
        {canEdit && (
          <Button variant="danger" onClick={actions.remove}>
            Delete draft
          </Button>
        )}
      </div>
    </section>
  );
}
