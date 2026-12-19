import type { InvoiceStatus, TicketStatus } from '../../../api/types';
import { VisuallyHidden } from '../VisuallyHidden';
import styles from './StatusBadge.module.css';

type Base = { size?: 'md' | 'lg'; shapeOnly?: boolean };
type Props = (Base & { kind: 'ticket'; status: TicketStatus }) | (Base & { kind: 'invoice'; status: InvoiceStatus });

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
      {props.shapeOnly ? <VisuallyHidden>{label}</VisuallyHidden> : label}
    </span>
  );
}
