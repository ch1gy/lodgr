import { Circle, CircleCheck, CircleDashed, CircleDot, CircleSlash, Send, type LucideIcon } from 'lucide-react';
import type { InvoiceStatus, TicketStatus } from '../../../api/types';
import { cx } from '../cx';
import styles from './StatusBadge.module.css';

type Props = { kind: 'ticket'; status: TicketStatus } | { kind: 'invoice'; status: InvoiceStatus };

interface Entry {
  label: string;
  icon: LucideIcon;
  filled?: boolean;
}

const TICKET: Record<TicketStatus, Entry> = {
  open: { label: 'Open', icon: Circle, filled: true },
  acknowledged: { label: 'Acknowledged', icon: CircleDot },
  pending: { label: 'Pending', icon: CircleDashed },
  closed: { label: 'Closed', icon: CircleCheck },
};

const INVOICE: Record<InvoiceStatus, Entry> = {
  draft: { label: 'Draft', icon: CircleDashed },
  sent: { label: 'Sent', icon: Send },
  paid: { label: 'Paid', icon: CircleCheck },
  void: { label: 'Void', icon: CircleSlash },
};

function entryFor(props: Props): Entry {
  return props.kind === 'ticket' ? TICKET[props.status] : INVOICE[props.status];
}

export function StatusShape(props: Props & { className?: string }) {
  const entry = entryFor(props);
  const Icon = entry.icon;
  return (
    <span className={cx(styles.shape, props.className)} data-kind={props.kind} data-status={props.status} aria-hidden="true">
      <Icon className={styles.icon} fill={entry.filled ? 'currentColor' : 'none'} />
    </span>
  );
}

export function StatusBadge(props: Props) {
  const entry = entryFor(props);
  const Icon = entry.icon;
  return (
    <span className={styles.root} data-kind={props.kind} data-status={props.status}>
      <Icon className={styles.icon} fill={entry.filled ? 'currentColor' : 'none'} aria-hidden="true" />
      {entry.label}
    </span>
  );
}
