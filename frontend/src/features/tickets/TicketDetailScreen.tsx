import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ArrowLeft, PanelRightOpen } from 'lucide-react';
import { admin } from '../../api/admin';
import { tickets as ticketsApi } from '../../api/tickets';
import { useAuth } from '../../auth/AuthContext';
import { MagicLinkModal } from '../../shared/legacyModals';
import { AppShell } from '../../shared/shell/AppShell';
import { SlaOdometer } from '../../shared/signature/SlaOdometer';
import { breakpoints, mobileQuery } from '../../shared/breakpoints';
import { useMediaQuery } from '../../shared/useMediaQuery';
import { Avatar } from '../../shared/ui/Avatar';
import { Button } from '../../shared/ui/Button';
import { ConfirmDialog } from '../../shared/ui/ConfirmDialog';
import { Drawer } from '../../shared/ui/Drawer';
import { ErrorState } from '../../shared/ui/ErrorState';
import { IconButton } from '../../shared/ui/IconButton';
import { LinkButton } from '../../shared/ui/LinkButton';
import { Skeleton } from '../../shared/ui/Skeleton';
import { toast } from '../../shared/ui/toast';
import { DateText } from '../../shared/ui/values/DateText';
import { ShortId } from '../../shared/ui/values/ShortId';
import { StatusBadge } from '../../shared/ui/values/StatusBadge';
import { attachmentName, downloadBlob, extractApiError, TICKET_TYPE_LABEL } from '../../utils/format';
import type { TicketAction } from '../../utils/ticketTransitions';
import { Composer } from './Composer';
import { ControlsPanel } from './ControlsPanel';
import { PriorityBars } from './PriorityBars';
import { QueueRail } from './QueueRail';
import { Thread } from './Thread';
import { usePersistedFlag } from './usePersistedFlag';
import styles from './TicketDetailScreen.module.css';

const QUEUE_KEY = 'lodgr.detail.queueCollapsed';
const PROPS_KEY = 'lodgr.detail.propsCollapsed';
const railsQuery = `(min-width: ${breakpoints.lg}px)`;
const queueQuery = `(min-width: ${breakpoints.xl}px)`;

function DetailSkeleton() {
  return (
    <div role="status" aria-label="Loading ticket" className={styles.article}>
      <Skeleton width="space-12" height="space-4" />
      <Skeleton width="space-12" height="space-8" className={styles.skeletonTitle} />
      <Skeleton width="space-12" height="space-5" className={styles.skeletonWide} />
      {[0, 1, 2].map((n) => (
        <Skeleton key={n} width="space-12" height="space-11" className={styles.skeletonWide} />
      ))}
    </div>
  );
}

export function TicketDetailScreen({ id }: { id: string }) {
  const { profile, isDesk, isScoped } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const mobile = useMediaQuery(mobileQuery);
  const rails = useMediaQuery(railsQuery);
  const queueVisible = useMediaQuery(queueQuery);
  const [queueCollapsed, setQueueCollapsed] = usePersistedFlag(QUEUE_KEY);
  const [propsCollapsed, setPropsCollapsed] = usePersistedFlag(PROPS_KEY);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [confirmMagic, setConfirmMagic] = useState(false);
  const [magicLink, setMagicLink] = useState<{ url: string; expiresInSecs: number } | null>(null);
  const replyRef = useRef<HTMLTextAreaElement>(null);

  const ticketQ = useQuery({
    queryKey: ['ticket', id],
    queryFn: () => ticketsApi.get(id),
    enabled: id !== '',
    refetchInterval: 30_000,
    refetchOnWindowFocus: false,
  });

  const queueQ = useQuery({
    queryKey: ['tickets', 1, 50],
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

  const clientName = useMemo(() => {
    const ticket = ticketQ.data;
    if (!ticket) return '';
    if (!isDesk) return profile?.name ?? 'You';
    return clientsQ.data?.find((c) => c.id === ticket.client_id)?.name ?? ticket.client_id.slice(0, 8);
  }, [ticketQ.data, isDesk, profile?.name, clientsQ.data]);

  const refreshTicket = () => {
    void qc.invalidateQueries({ queryKey: ['ticket', id] });
    void qc.invalidateQueries({ queryKey: ['tickets'] });
  };

  const replyM = useMutation({
    mutationFn: (vars: { body: string; file: File | null }) => ticketsApi.postMessage(id, vars.body, vars.file ?? undefined),
    onSuccess: refreshTicket,
    onError: (error) => toast.show({ title: extractApiError(error, 'Could not send the reply'), tone: 'error' }),
  });

  const noteM = useMutation({
    mutationFn: (body: string) => ticketsApi.addNote(id, body),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['notes', id] }),
    onError: (error) => toast.show({ title: extractApiError(error, 'Could not save the note'), tone: 'error' }),
  });

  const transitionM = useMutation({
    mutationFn: (action: TicketAction) => {
      if (action === 'ack') return ticketsApi.ack(id);
      if (action === 'pend') return ticketsApi.pend(id);
      if (action === 'reopen') return ticketsApi.reopen(id);
      return ticketsApi.close(id);
    },
    onSuccess: refreshTicket,
    onError: (error) => toast.show({ title: extractApiError(error, 'Could not change the status'), tone: 'error' }),
  });

  const magicM = useMutation({
    mutationFn: () => ticketsApi.magicLinkFor(id),
    onSuccess: (data) => setMagicLink({ url: data.url, expiresInSecs: data.expires_in_secs }),
    onError: (error) => toast.show({ title: extractApiError(error, 'Could not create the link'), tone: 'error' }),
  });

  const attachmentM = useMutation({
    mutationFn: async (path: string) => downloadBlob(await ticketsApi.downloadAttachment(path), attachmentName(path)),
    onError: (error) => toast.show({ title: extractApiError(error, 'Could not download the file'), tone: 'error' }),
  });

  const ticket = ticketQ.data;
  const showRails = rails && !isScoped;
  const showQueue = queueVisible && !isScoped;
  const canOpenDetails = !isScoped && !showRails;

  const body = (() => {
    if (ticketQ.isLoading) return <DetailSkeleton />;
    if (ticketQ.isError || !ticket) {
      return (
        <div className={styles.article}>
          <ErrorState
            title="Couldn't load that ticket."
            body="It may have been closed or moved. Check your connection, then try again."
            onRetry={() => void ticketQ.refetch()}
          />
          <div className={styles.errorLink}>
            <LinkButton to="/tickets" variant="ghost" icon={ArrowLeft}>
              Back to tickets
            </LinkButton>
          </div>
        </div>
      );
    }

    const entries = ticket.thread;
    const closed = ticket.status === 'closed';
    return (
      <article className={styles.article} aria-labelledby="ticket-title">
        <p className={styles.metaLine}>
          <ShortId id={ticket.id} />
          <span>{ticket.category ?? TICKET_TYPE_LABEL[ticket.ticket_type]}</span>
          <span>
            Opened <DateText value={ticket.created_at} mode="relative" />
          </span>
        </p>
        <h1 id="ticket-title" className={styles.title}>
          {ticket.title}
        </h1>
        <dl className={styles.strip}>
          <div className={styles.cell}>
            <dt>Client</dt>
            <dd className={styles.client}>
              <span className={styles.avatar}>
                <Avatar name={clientName} size="sm" />
              </span>
              {clientName}
            </dd>
          </div>
          <div className={styles.cell}>
            <dt>Status</dt>
            <dd>
              <StatusBadge kind="ticket" status={ticket.status} />
            </dd>
          </div>
          <div className={styles.cell}>
            <dt>Due</dt>
            <dd className={styles.clock}>
              {closed ? (
                '–'
              ) : (
                <SlaOdometer dueDate={ticket.due_date} estimatedCompletion={ticket.estimated_completion} size="md" />
              )}
            </dd>
          </div>
          <div className={styles.cell}>
            <dt>Priority</dt>
            <dd>
              <PriorityBars priority={ticket.priority} />
            </dd>
          </div>
        </dl>
        {ticket.description && (
          <div className={styles.markdown}>
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{ticket.description}</ReactMarkdown>
          </div>
        )}
        <Thread entries={entries} onDownload={(path) => attachmentM.mutate(path)} downloading={attachmentM.isPending} />
        <Composer
          isDesk={isDesk}
          closed={closed}
          textareaRef={replyRef}
          onReply={(text, file) => replyM.mutateAsync({ body: text, file })}
          onNote={(text) => noteM.mutateAsync(text)}
        />
      </article>
    );
  })();

  const controls = ticket ? (
    <ControlsPanel
      ticket={ticket}
      clientName={clientName}
      isDesk={isDesk}
      notes={notesQ.data ?? []}
      busy={transitionM.isPending}
      magicPending={magicM.isPending}
      onAction={(action) => {
        transitionM.mutate(action);
        setDetailsOpen(false);
      }}
      onRequestClose={() => {
        setDetailsOpen(false);
        setConfirmClose(true);
      }}
      onRequestMagicLink={() => {
        setDetailsOpen(false);
        setConfirmMagic(true);
      }}
    />
  ) : null;

  const focusReply = () => {
    replyRef.current?.scrollIntoView({ block: 'center' });
    replyRef.current?.focus();
  };

  const header = mobile ? (
    <div className={styles.mobileBar}>
      <IconButton icon={ArrowLeft} label="Back to tickets" onClick={() => navigate('/tickets')} />
      {ticket && <ShortId id={ticket.id} />}
      <span className={styles.spacer} />
      {ticket && !isScoped && (
        <Button variant="secondary" size="sm" onClick={() => setDetailsOpen(true)}>
          Details
        </Button>
      )}
      {ticket && (
        <Button variant="primary" size="sm" onClick={focusReply}>
          Reply
        </Button>
      )}
    </div>
  ) : (
    <nav className={styles.crumbs} aria-label="Breadcrumb">
      {!isScoped && (
        <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={() => navigate('/tickets')}>
          Tickets
        </Button>
      )}
      {ticket && (
        <span className={styles.crumbText}>
          <ShortId id={ticket.id} />
          <span>{clientName}</span>
        </span>
      )}
      <span className={styles.spacer} />
      {showRails && (
        <span className={styles.modes} role="group" aria-label="Layout">
          <Button
            variant={!queueCollapsed && !propsCollapsed ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => {
              setQueueCollapsed(false);
              setPropsCollapsed(false);
            }}
          >
            Working
          </Button>
          <Button
            variant={queueCollapsed && propsCollapsed ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => {
              setQueueCollapsed(true);
              setPropsCollapsed(true);
            }}
          >
            Reading
          </Button>
        </span>
      )}
      {canOpenDetails && ticket && (
        <Button variant="secondary" size="sm" icon={PanelRightOpen} onClick={() => setDetailsOpen(true)}>
          Details
        </Button>
      )}
    </nav>
  );

  return (
    <AppShell>
      {header}
      <div
        className={styles.body}
        data-queue={showQueue ? (queueCollapsed ? 'collapsed' : 'open') : 'none'}
        data-props={showRails ? (propsCollapsed ? 'collapsed' : 'open') : 'none'}
      >
        {showQueue && (
          <QueueRail
            tickets={queueQ.data?.tickets ?? []}
            total={queueQ.data?.total ?? 0}
            currentId={id}
            collapsed={queueCollapsed}
            onToggle={() => setQueueCollapsed((v) => !v)}
          />
        )}
        {body}
        {showRails && ticket && (
          <aside className={styles.props} aria-label="Ticket controls" data-collapsed={propsCollapsed ? '' : undefined}>
            <div className={styles.propsHead}>
              <IconButton
                icon={PanelRightOpen}
                label={propsCollapsed ? 'Expand controls' : 'Collapse controls'}
                size="sm"
                aria-expanded={!propsCollapsed}
                onClick={() => setPropsCollapsed((v) => !v)}
              />
              <h2 className={styles.propsTitle}>Controls</h2>
            </div>
            {!propsCollapsed && <div className={styles.propsBody}>{controls}</div>}
          </aside>
        )}
      </div>

      {!showRails && !isScoped && (
        <Drawer title="Ticket details" side="bottom" open={detailsOpen} onOpenChange={setDetailsOpen}>
          {controls}
        </Drawer>
      )}

      <ConfirmDialog
        title="Close this ticket?"
        body="Clients can still reply to reopen it."
        confirmLabel="Close ticket"
        tone="danger"
        open={confirmClose}
        onOpenChange={setConfirmClose}
        onConfirm={() => transitionM.mutate('close')}
      />
      <ConfirmDialog
        title="Generate access link for this ticket?"
        body="Anyone who opens this link can view and reply to this ticket as the client, for up to 24h. Only share it with the client themselves."
        confirmLabel="Generate link"
        open={confirmMagic}
        onOpenChange={setConfirmMagic}
        onConfirm={() => magicM.mutate()}
      />
      {magicLink && ticket && (
        <MagicLinkModal
          url={magicLink.url}
          expiresInSecs={magicLink.expiresInSecs}
          scope="ticket"
          ticketId={ticket.id.slice(0, 8)}
          onClose={() => setMagicLink(null)}
          onRegenerate={async () => {
            const data = await ticketsApi.magicLinkFor(id);
            setMagicLink({ url: data.url, expiresInSecs: data.expires_in_secs });
          }}
        />
      )}
    </AppShell>
  );
}
