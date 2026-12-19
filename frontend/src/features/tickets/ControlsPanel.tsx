import type { ReactNode } from 'react';
import { Link2 } from 'lucide-react';
import type { InternalNote, TicketResponse } from '../../api/types';
import { Button } from '../../shared/ui/Button';
import { DateText } from '../../shared/ui/values/DateText';
import { StatusBadge } from '../../shared/ui/values/StatusBadge';
import { TICKET_TYPE_LABEL } from '../../utils/format';
import { availableTicketActions, type TicketAction } from '../../utils/ticketTransitions';
import styles from './ControlsPanel.module.css';

export interface ControlsPanelProps {
  ticket: TicketResponse;
  clientName: string;
  isDesk: boolean;
  notes: InternalNote[];
  busy: boolean;
  magicPending: boolean;
  onAction: (action: TicketAction) => void;
  onRequestClose: () => void;
  onRequestMagicLink: () => void;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.row}>
      <dt className={styles.key}>{label}</dt>
      <dd className={styles.value}>{children}</dd>
    </div>
  );
}

function Properties({ ticket }: { ticket: TicketResponse }) {
  return (
    <dl className={styles.list}>
      <Row label="Priority">{ticket.priority}</Row>
      <Row label="Category">{ticket.category ?? '–'}</Row>
      <Row label="Type">{TICKET_TYPE_LABEL[ticket.ticket_type]}</Row>
      <Row label="Due">{ticket.due_date ? <DateText value={ticket.due_date} mode="date" /> : '–'}</Row>
      <Row label="Created">
        <DateText value={ticket.created_at} mode="date" />
      </Row>
      <Row label="Recurring">{ticket.recurring ? `Every ${ticket.recurring_interval_days ?? '?'} days` : '–'}</Row>
    </dl>
  );
}

export function ControlsPanel({
  ticket,
  clientName,
  isDesk,
  notes,
  busy,
  magicPending,
  onAction,
  onRequestClose,
  onRequestMagicLink,
}: ControlsPanelProps) {
  if (!isDesk) {
    return (
      <div className={styles.root}>
        <section className={styles.section}>
          <h2 className={styles.heading}>Status</h2>
          <StatusBadge kind="ticket" status={ticket.status} size="lg" />
        </section>
        <section className={styles.section}>
          <h2 className={styles.heading}>Properties</h2>
          <Properties ticket={ticket} />
        </section>
      </div>
    );
  }

  const can = availableTicketActions(ticket.status);

  return (
    <div className={styles.root}>
      <section className={styles.section}>
        <h2 className={styles.heading}>Status</h2>
        <div className={styles.actions}>
          <Button variant="primary" disabled={!can.ack || busy} onClick={() => onAction('ack')}>
            Acknowledge
          </Button>
          <Button variant="secondary" disabled={!can.pend || busy} onClick={() => onAction('pend')}>
            Pend on client
          </Button>
          <Button variant="danger" disabled={!can.close || busy} onClick={onRequestClose}>
            Close ticket
          </Button>
          <Button variant="secondary" disabled={!can.reopen || busy} onClick={() => onAction('reopen')}>
            Reopen ticket
          </Button>
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>Properties</h2>
        <Properties ticket={ticket} />
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>Client</h2>
        <dl className={styles.list}>
          <Row label="Name">{clientName}</Row>
          <Row label="Created by">{ticket.created_by === ticket.client_id ? 'The client' : 'The desk'}</Row>
        </dl>
      </section>

      {notes.length > 0 && (
        <section className={styles.section}>
          <h2 className={styles.heading}>Internal notes ({notes.length})</h2>
          <ul className={styles.notes}>
            {notes.map((note) => (
              <li key={note.id} className={styles.note}>
                <p className={styles.noteBody}>{note.body}</p>
                <span className={styles.noteMeta}>
                  <DateText value={note.created_at} mode="datetime" />
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={styles.section}>
        <Button variant="secondary" icon={Link2} pending={magicPending} onClick={onRequestMagicLink}>
          Magic link for client
        </Button>
      </section>
    </div>
  );
}
