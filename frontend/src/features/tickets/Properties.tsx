import type { InternalNote, TicketWithThread } from '../../api/types';
import { DateText } from '../../shared/ui/values/DateText';
import { ShortId } from '../../shared/ui/values/ShortId';
import { TICKET_TYPE_LABEL } from '../../utils/format';
import { PriorityBars } from './PriorityBars';
import styles from './Properties.module.css';

export interface PropertiesProps {
  ticket: TicketWithThread;
  client: string;
  isDesk: boolean;
}

export function Properties({ ticket, client, isDesk }: PropertiesProps) {
  return (
    <dl className={styles.list}>
      <div className={styles.row}>
        <dt>Client</dt>
        <dd>{client}</dd>
      </div>
      {ticket.sub_client_name && (
        <div className={styles.row}>
          <dt>Sub-client</dt>
          <dd>{ticket.sub_client_name}</dd>
        </div>
      )}
      <div className={styles.row}>
        <dt>Priority</dt>
        <dd>
          <PriorityBars priority={ticket.priority} />
        </dd>
      </div>
      <div className={styles.row}>
        <dt>Type</dt>
        <dd>{TICKET_TYPE_LABEL[ticket.ticket_type]}</dd>
      </div>
      <div className={styles.row}>
        <dt>Category</dt>
        <dd>{ticket.category ?? 'None'}</dd>
      </div>
      <div className={styles.row}>
        <dt>Due</dt>
        <dd>{ticket.due_date ? <DateText value={ticket.due_date} mode="date" /> : 'No due date'}</dd>
      </div>
      <div className={styles.row}>
        <dt>Opened</dt>
        <dd>
          <DateText value={ticket.created_at} mode="date" />
        </dd>
      </div>
      <div className={styles.row}>
        <dt>Recurring</dt>
        <dd>{ticket.recurring ? `Every ${ticket.recurring_interval_days ?? '?'} days` : 'No'}</dd>
      </div>
      {isDesk && (
        <div className={styles.row}>
          <dt>Ticket</dt>
          <dd>
            <ShortId id={ticket.id} />
          </dd>
        </div>
      )}
    </dl>
  );
}

export function InternalNotes({ notes }: { notes: InternalNote[] }) {
  if (notes.length === 0) return null;
  return (
    <section className={styles.notes} aria-label="Internal notes">
      <h2 className={styles.notesTitle}>Internal notes ({notes.length})</h2>
      <ul className={styles.noteList}>
        {notes.map((n) => (
          <li key={n.id} className={styles.note}>
            <p className={styles.noteBody}>{n.body}</p>
            <span className={styles.noteMeta}>
              <DateText value={n.created_at} mode="relative" />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
