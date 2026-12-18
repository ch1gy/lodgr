import { memo, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import type { TicketResponse } from '../../api/types';
import { SlaOdometer } from '../../shared/signature/SlaOdometer';
import type { MorphVars } from '../../shared/signature/useRowMorph';
import { Checkbox } from '../../shared/ui/Checkbox';
import { DateText } from '../../shared/ui/values/DateText';
import { ShortId } from '../../shared/ui/values/ShortId';
import { StatusShape } from '../../shared/ui/values/StatusBadge';
import { VisuallyHidden } from '../../shared/ui/VisuallyHidden';
import { isUrgentTicket } from './ticketModel';
import styles from './TicketRow.module.css';

export interface TicketRowProps {
  ticket: TicketResponse;
  client: string;
  isOpen: boolean;
  isNew: boolean;
  checked: boolean;
  selecting: boolean;
  selectable: boolean;
  morphVars?: MorphVars;
  onToggle: (id: string) => void;
  onActivate: (event: MouseEvent<HTMLAnchorElement>, ticket: TicketResponse) => void;
}

export const TicketRow = memo(function TicketRow({
  ticket,
  client,
  isOpen,
  isNew,
  checked,
  selecting,
  selectable,
  morphVars,
  onToggle,
  onActivate,
}: TicketRowProps) {
  const urgent = isUrgentTicket(ticket);
  return (
    <div
      className={styles.item}
      data-ticket-id={ticket.id}
      data-open={isOpen ? '' : undefined}
      data-checked={checked ? '' : undefined}
      data-selecting={selecting ? '' : undefined}
      data-urgent={urgent ? '' : undefined}
    >
      <Link
        to={`/tickets/${ticket.id}`}
        className={styles.link}
        aria-current={isOpen ? 'page' : undefined}
        style={{ ...morphVars }}
        onClick={(event) => onActivate(event, ticket)}
      >
        <span className={styles.status}>
          <StatusShape kind="ticket" status={ticket.status} />
          <VisuallyHidden>{ticket.status}</VisuallyHidden>
        </span>
        <span className={styles.title} data-testid="ticket-title">
          {isNew && (
            <>
              <span className={styles.newDot} aria-hidden="true" />
              <VisuallyHidden>New</VisuallyHidden>
            </>
          )}
          <span className={styles.titleText}>{ticket.title}</span>
        </span>
        <span className={styles.sla}>
          {ticket.status !== 'closed' && (
            <SlaOdometer dueDate={ticket.due_date} estimatedCompletion={ticket.estimated_completion} urgent={urgent} />
          )}
        </span>
        <span className={styles.meta}>
          <span className={styles.client}>{client}</span>
          {ticket.sub_client_name && <span className={styles.sub}>{ticket.sub_client_name}</span>}
          <ShortId id={ticket.id} />
          <DateText value={ticket.created_at} mode="relative" />
          {ticket.recurring && <span className={styles.recurring}>Recurring</span>}
        </span>
      </Link>
      {selectable && (
        <span className={styles.check}>
          <Checkbox label={`Select ticket ${ticket.title}`} hideLabel checked={checked} onCheckedChange={() => onToggle(ticket.id)} />
        </span>
      )}
    </div>
  );
});
