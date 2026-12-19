import type { MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import type { TicketResponse } from '../../api/types';
import { SlaOdometer } from '../../shared/signature/SlaOdometer';
import { SwipeRow } from '../../shared/signature/SwipeRow';
import { VisuallyHidden } from '../../shared/ui/VisuallyHidden';
import { Avatar } from '../../shared/ui/Avatar';
import { Checkbox } from '../../shared/ui/Checkbox';
import { DateText } from '../../shared/ui/values/DateText';
import { ShortId } from '../../shared/ui/values/ShortId';
import { StatusBadge } from '../../shared/ui/values/StatusBadge';
import { isTriageable } from '../../utils/ticketTransitions';
import { isUrgentOpen } from '../../utils/sla';
import { TICKET_TYPE_LABEL } from '../../utils/format';
import styles from './TicketRow.module.css';

export interface TicketRowProps {
  rowRef: (el: HTMLLIElement | null) => void;
  ticket: TicketResponse;
  index: number;
  clientName: string;
  isDesk: boolean;
  selecting: boolean;
  checked: boolean;
  isNew: boolean;
  morph: boolean;
  onToggle: () => void;
  onOpen: (event: MouseEvent<HTMLAnchorElement>) => void;
  onAcknowledge: () => Promise<unknown>;
  onResolve: () => Promise<unknown>;
}

export function TicketRow({
  rowRef,
  ticket,
  index,
  clientName,
  isDesk,
  selecting,
  checked,
  isNew,
  morph,
  onToggle,
  onOpen,
  onAcknowledge,
  onResolve,
}: TicketRowProps) {
  const canSelect = isDesk && isTriageable(ticket.status);
  const hot = isUrgentOpen(ticket.priority, ticket.status);

  const body = (
    <div className={styles.grid} data-select={isDesk ? '' : undefined}>
      {isDesk && (
        <span className={styles.check} data-active={canSelect && (selecting || checked) ? '' : undefined}>
          {canSelect && (
            <Checkbox label={`Select ticket #${ticket.id.slice(0, 8)}`} hideLabel checked={checked} onCheckedChange={onToggle} />
          )}
        </span>
      )}
      <Link
        to={`/tickets/${ticket.id}`}
        className={styles.link}
        data-hot={hot ? '' : undefined}
        data-new={isNew ? '' : undefined}
        data-checked={checked ? '' : undefined}
        onClick={(e) => {
          if (selecting && canSelect) {
            e.preventDefault();
            onToggle();
            return;
          }
          onOpen(e);
        }}
      >
        <span className={styles.seq}>{String(index + 1).padStart(3, '0')}</span>
        <span className={styles.client}>
          <span className={styles.avatarSlot} aria-hidden="true">
            <Avatar name={clientName} size="sm" />
          </span>
          <span className={styles.clientText}>
            <span className={styles.clientName}>{clientName}</span>
            <span className={styles.clientId}>
              <ShortId id={ticket.id} />
            </span>
          </span>
        </span>
        <span className={styles.titleCell}>
          <span className={styles.titleLine}>
            {isNew && <span className={styles.newTag}>New</span>}
            <span className={styles.title} data-testid="ticket-title">
              {ticket.title}
            </span>
          </span>
          <span className={styles.category}>
            {ticket.category ?? TICKET_TYPE_LABEL[ticket.ticket_type]}
            {ticket.recurring && <span className={styles.recurring}>Recurring</span>}
          </span>
        </span>
        <span className={styles.sub}>{ticket.sub_client_name && <span className={styles.chip}>{ticket.sub_client_name}</span>}</span>
        <span className={styles.opened}>
          <DateText value={ticket.created_at} mode="relative" />
        </span>
        <span className={styles.status}>
          <StatusBadge kind="ticket" status={ticket.status} />
        </span>
        <span className={styles.sla}>
          {ticket.status === 'closed' ? (
            <span className={styles.noSla}>
              <span aria-hidden="true">–</span>
              <VisuallyHidden>Closed</VisuallyHidden>
            </span>
          ) : (
            <SlaOdometer dueDate={ticket.due_date} estimatedCompletion={ticket.estimated_completion} />
          )}
        </span>
        <ChevronRight className={styles.chevron} aria-hidden="true" />
      </Link>
    </div>
  );

  return (
    <li ref={rowRef} className={styles.item} data-morph={morph ? '' : undefined} data-selecting={selecting ? '' : undefined}>
      {isDesk && isTriageable(ticket.status) ? (
        <SwipeRow status={ticket.status} onAcknowledge={onAcknowledge} onResolve={onResolve}>
          {body}
        </SwipeRow>
      ) : (
        body
      )}
    </li>
  );
}
