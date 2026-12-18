import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { admin } from '../../api/admin';
import { tickets as ticketsApi } from '../../api/tickets';
import type { PaginatedTickets, TicketWithThread } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { SlaOdometer } from '../../shared/signature/SlaOdometer';
import { useMorph } from '../../theme/MorphContext';
import {
  Avatar,
  Button,
  DateText,
  ErrorState,
  IconButton,
  LinkButton,
  ShortId,
  Skeleton,
  StatusBadge,
} from '../../shared/ui';
import { extractApiError, TICKET_TYPE_LABEL } from '../../utils/format';
import { Composer } from './Composer';
import { neighbours, visibleTicketIds } from './listContext';
import { QueueDrawer } from './QueueDrawer';
import { Thread } from './Thread';
import { TicketControls } from './TicketControls';
import styles from './TicketDetailScreen.module.css';

const QUEUE_KEY = ['tickets', 1, 50] as const;

function cap(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

export function TicketDetailScreen({ id }: { id: string }) {
  const { isDesk, isScoped, profile } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { morphId } = useMorph();
  const [queueOpen, setQueueOpen] = useState(false);

  const cachedQueue = qc.getQueryData<PaginatedTickets>(QUEUE_KEY);

  const ticketQ = useQuery({
    queryKey: ['ticket', id],
    queryFn: () => ticketsApi.get(id),
    enabled: id !== '',
    refetchInterval: 30_000,
    refetchOnWindowFocus: false,
    placeholderData: () => {
      const hit = qc.getQueryData<PaginatedTickets>(QUEUE_KEY)?.tickets.find((t) => t.id === id);
      return hit ? ({ ...hit, thread: [] } satisfies TicketWithThread) : undefined;
    },
  });

  const queueQ = useQuery({
    queryKey: QUEUE_KEY,
    queryFn: () => ticketsApi.list(1, 50),
    enabled: !isScoped,
    refetchInterval: 60_000,
    refetchOnWindowFocus: false,
  });

  const notesQ = useQuery({
    queryKey: ['notes', id],
    queryFn: () => ticketsApi.listNotes(id),
    enabled: id !== '' && isDesk,
    refetchOnWindowFocus: false,
  });

  const clientsQ = useQuery({
    queryKey: ['clients'],
    queryFn: () => admin.listClients(),
    enabled: isDesk,
    staleTime: 5 * 60_000,
  });

  const queue = queueQ.data ?? cachedQueue;
  const ticket = ticketQ.data;
  const placeholder = ticketQ.isPlaceholderData;

  const clientName = useMemo(() => {
    if (!ticket) return '';
    if (!isDesk) return profile?.name ?? 'You';
    return clientsQ.data?.find((c) => c.id === ticket.client_id)?.name ?? `Client ${ticket.client_id.slice(0, 8)}`;
  }, [ticket, isDesk, profile?.name, clientsQ.data]);

  const order = useMemo(() => {
    const published = visibleTicketIds();
    if (published.includes(id)) return published;
    return (queue?.tickets ?? []).map((t) => t.id);
  }, [id, queue]);
  const { previous, next } = neighbours(order, id);

  const back = (
    <nav className={styles.crumb} aria-label="Breadcrumb">
      <LinkButton to="/tickets" variant="ghost" icon={ArrowLeft}>
        Tickets
      </LinkButton>
    </nav>
  );

  if (ticketQ.isLoading) {
    return (
      <div className={styles.column}>
        {!isScoped && back}
        <div className={styles.card} role="status" aria-label="Loading ticket">
          <Skeleton width="space-12" height="space-7" />
          <Skeleton width="space-11" height="space-4" />
          <Skeleton width="space-12" height="space-9" />
        </div>
        <div className={styles.skeletons}>
          <Skeleton shape="block" width="space-12" height="space-10" />
          <Skeleton shape="block" width="space-12" height="space-10" />
          <Skeleton shape="block" width="space-12" height="space-10" />
        </div>
      </div>
    );
  }

  if (ticketQ.isError || !ticket) {
    return (
      <div className={styles.column}>
        <ErrorState
          title="Couldn't load that ticket."
          body={extractApiError(ticketQ.error, 'It may have been moved or removed.')}
          onRetry={() => void ticketQ.refetch()}
          secondary={
            !isScoped && (
              <LinkButton to="/tickets" variant="ghost">
                Back to tickets
              </LinkButton>
            )
          }
        />
      </div>
    );
  }

  const morphing = morphId === id;
  const closed = ticket.status === 'closed';

  return (
    <div className={styles.column}>
      <div className={styles.top}>
        {!isScoped && back}
        {!isScoped && (
          <div className={styles.nav}>
            <IconButton
              icon={ChevronLeft}
              label="Previous ticket"
              disabled={previous === null}
              onClick={() => previous && navigate(`/tickets/${previous}`)}
            />
            <IconButton
              icon={ChevronRight}
              label="Next ticket"
              disabled={next === null}
              onClick={() => next && navigate(`/tickets/${next}`)}
            />
            <Button onClick={() => setQueueOpen(true)}>Queue</Button>
          </div>
        )}
      </div>

      <article className={styles.card} aria-labelledby="ticket-title">
        <p className={styles.eyebrow}>
          <ShortId id={ticket.id} />
          <span>
            Opened <DateText value={ticket.created_at} mode="relative" />
          </span>
        </p>
        <div className={styles.head}>
          <h1 id="ticket-title" className={styles.title} data-morph={morphing ? 'headline' : undefined}>
            {ticket.title}
          </h1>
          <div className={styles.chips}>
            <StatusBadge kind="ticket" status={ticket.status} />
            {!closed && (
              <span className={styles.sla} data-morph={morphing ? 'clock' : undefined}>
                <SlaOdometer dueDate={ticket.due_date} estimatedCompletion={ticket.estimated_completion} size="md" withWords />
              </span>
            )}
          </div>
        </div>

        <dl className={styles.facts}>
          <div>
            <dt>Client</dt>
            <dd className={styles.client}>
              <span data-morph={morphing ? 'avatar' : undefined}>
                <Avatar name={clientName} size="sm" />
              </span>
              {clientName}
            </dd>
          </div>
          <div>
            <dt>Priority</dt>
            <dd>
              <span className={styles.priority} data-priority={ticket.priority}>
                {cap(ticket.priority)}
              </span>
            </dd>
          </div>
          <div>
            <dt>Due</dt>
            <dd>{ticket.due_date ? <DateText value={ticket.due_date} mode="datetime" /> : 'No due date'}</dd>
          </div>
          <div>
            <dt>Category</dt>
            <dd>{ticket.category ?? TICKET_TYPE_LABEL[ticket.ticket_type]}</dd>
          </div>
        </dl>

        {ticket.description && (
          <div className={styles.description}>
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{ticket.description}</ReactMarkdown>
          </div>
        )}
      </article>

      {isDesk && <TicketControls ticket={ticket} />}

      {placeholder ? (
        <div className={styles.skeletons} role="status" aria-label="Loading conversation">
          <Skeleton shape="block" width="space-12" height="space-10" />
          <Skeleton shape="block" width="space-12" height="space-10" />
        </div>
      ) : (
        <Thread messages={ticket.thread} notes={notesQ.data ?? []} showNotes={isDesk} />
      )}

      <Composer ticketId={id} isDesk={isDesk} closed={closed} />

      {!isScoped && (
        <QueueDrawer
          open={queueOpen}
          onOpenChange={setQueueOpen}
          tickets={queue?.tickets ?? []}
          total={queue?.total ?? 0}
          currentId={id}
        />
      )}
    </div>
  );
}
