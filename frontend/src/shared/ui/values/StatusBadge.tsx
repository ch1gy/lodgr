import type { InvoiceStatus, TicketStatus } from '../../../api/types';
import styles from './StatusBadge.module.css';

type Props = { kind: 'ticket'; status: TicketStatus; size?: 'md' | 'lg' } | { kind: 'invoice'; status: InvoiceStatus; size?: 'md' | 'lg' };

const TICKET: Record<TicketStatus, string> = {
  open: 'Open',
  acknowledged: 'Acknowledged',
  pending: 'Pending',
  closed: 'Closed',
};

const INVOICE: Record<InvoiceStatus, string> = {
  draft: 'Draft',
  sent: 'Sent',
  paid: 'Paid',
  void: 'Void',
};

export function StatusBadge(props: Props) {
  const label = props.kind === 'ticket' ? TICKET[props.status] : INVOICE[props.status];
  return (
    <span className={styles.root} data-kind={props.kind} data-status={props.status} data-size={props.size ?? 'md'}>
      <span className={styles.shape} aria-hidden="true" />
      {label}
    </span>
  );
}
