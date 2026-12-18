import { Ban, CircleCheck, CircleDashed, CircleDot, Clock, Eye, FilePen, Send, type LucideIcon } from 'lucide-react';
import type { InvoiceStatus, TicketStatus } from '../../../api/types';
import styles from './StatusBadge.module.css';

type Props = { kind: 'ticket'; status: TicketStatus } | { kind: 'invoice'; status: InvoiceStatus };

const TICKET: Record<TicketStatus, { label: string; icon: LucideIcon }> = {
  open: { label: 'Open', icon: CircleDot },
  acknowledged: { label: 'Acknowledged', icon: Eye },
  pending: { label: 'Pending', icon: Clock },
  closed: { label: 'Closed', icon: CircleCheck },
};

const INVOICE: Record<InvoiceStatus, { label: string; icon: LucideIcon }> = {
  draft: { label: 'Draft', icon: FilePen },
  sent: { label: 'Sent', icon: Send },
  paid: { label: 'Paid', icon: CircleCheck },
  void: { label: 'Void', icon: Ban },
};

export function StatusBadge(props: Props) {
  const entry = props.kind === 'ticket' ? TICKET[props.status] : INVOICE[props.status];
  const Icon = entry.icon ?? CircleDashed;
  return (
    <span className={styles.root} data-kind={props.kind} data-status={props.status}>
      <Icon className={styles.icon} />
      {entry.label}
    </span>
  );
}
