import type { MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import type { TicketResponse } from '../../api/types';
import { SlaOdometer } from '../../shared/signature/SlaOdometer';
import { Avatar, Checkbox, DateText, ShortId, StatusBadge } from '../../shared/ui';
import { TICKET_TYPE_LABEL } from '../../utils/format';
import { isUrgentOpen } from './ticketList';
import styles from './TicketCard.module.css';

export interface TicketCardProps {
  ticket: TicketResponse;
  clientName: string;
  index: number;
  isNew: boolean;
  morphing: boolean;
  selectable: boolean;
  selecting: boolean;
  checked: boolean;
  staggered: boolean;
  onToggle: (id: string) => void;
  onOpen: (event: MouseEvent, id: string) => void;
}

export function TicketCard({
  ticket,
  clientName,
  index,
  isNew,
  morphing,
  selectable,
  selecting,
  checked,
  staggered,
  onToggle,
  onOpen,
}: TicketCardProps) {
  const urgent = isUrgentOpen(ticket);
  const handleClick = (event: MouseEvent) => {
    if (selecting && selectable) {
      event.preventDefault();
      onToggle(ticket.id);
      return;
    }
    onOpen(event, ticket.id);
  };

  return (
    <div className={styles.wrap}>
      {selecting && selectable && (
        <div className={styles.check}>
          <Checkbox
            label={`Select ${ticket.title}`}
            hideLabel
            checked={checked}
            onCheckedChange={() => onToggle(ticket.id)}
          />
        </div>
      )}
      <Link
        to={`/tickets/${ticket.id}`}
        className={styles.card}
        data-urgent={urgent ? '' : undefined}
        data-new={isNew ? '' : undefined}
        data-checked={checked ? '' : undefined}
        data-selecting={selecting && selectable ? '' : undefined}
        data-staggered={staggered ? '' : undefined}
        style={{ '--i': index }}
        onClick={handleClick}
      >
        <span className={styles.avatar} data-morph={morphing ? 'avatar' : undefined}>
          <Avatar name={clientName} size="md" />
        </span>
        <span className={styles.body}>
          <span className={styles.title} data-testid="ticket-title" data-morph={morphing ? 'headline' : undefined}>
            {ticket.title}
          </span>
          <span className={styles.meta}>
            <span className={styles.client}>{clientName}</span>
            <ShortId id={ticket.id} />
            <span>{ticket.category ?? TICKET_TYPE_LABEL[ticket.ticket_type]}</span>
            {ticket.sub_client_name && <span className={styles.chip}>{ticket.sub_client_name}</span>}
            <span>
              Opened <DateText value={ticket.created_at} mode="relative" />
            </span>
            {ticket.recurring && (
              <span className={styles.recurring}>
                <RefreshCw className={styles.recurIcon} aria-hidden="true" />
                Recurring
              </span>
            )}
          </span>
        </span>
        <span className={styles.status}>
          {isNew && <span className={styles.newPill}>New</span>}
          <StatusBadge kind="ticket" status={ticket.status} />
          {ticket.status !== 'closed' && (
            <span className={styles.sla} data-morph={morphing ? 'clock' : undefined}>
              <SlaOdometer dueDate={ticket.due_date} estimatedCompletion={ticket.estimated_completion} withWords />
            </span>
          )}
        </span>
      </Link>
    </div>
  );
}
