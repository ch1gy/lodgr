import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ArrowLeft, Ellipsis, Info } from 'lucide-react';
import { tickets as ticketsApi } from '../../api/tickets';
import { useAuth } from '../../auth/AuthContext';
import { MagicLinkModal } from '../../components/MagicLinkModal';
import { SlaOdometer } from '../../shared/signature/SlaOdometer';
import { useRowMorph } from '../../shared/signature/useRowMorph';
import { mobileQuery } from '../../shared/breakpoints';
import { useMediaQuery } from '../../shared/useMediaQuery';
import { ConfirmDialog } from '../../shared/ui/ConfirmDialog';
import { Drawer } from '../../shared/ui/Drawer';
import { ErrorState } from '../../shared/ui/ErrorState';
import { IconButton } from '../../shared/ui/IconButton';
import { Popover } from '../../shared/ui/Popover';
import { Skeleton } from '../../shared/ui/Skeleton';
import { toast } from '../../shared/ui/toast';
import { StatusBadge, StatusShape } from '../../shared/ui/values/StatusBadge';
import { extractApiError } from '../../utils/format';
import { Composer } from './Composer';
import { InternalNotes, Properties } from './Properties';
import { Thread } from './Thread';
import { TicketControls } from './TicketControls';
import { isUrgentTicket } from './ticketModel';
import { useClientNames } from './useTicketData';
import { useTicketDetail, useTicketNotes, useTransition } from './useTicketDetail';
import styles from './TicketDetailScreen.module.css';

const WIDE_QUERY = '(min-width: 1440px)';

export function TicketDetailScreen({ id }: { id: string }) {
  const { isDesk } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const mobile = useMediaQuery(mobileQuery);
  const wide = useMediaQuery(WIDE_QUERY);
  const clientName = useClientNames();
  const morph = useRowMorph();
  const vars = morph.targetVars(id);

  const query = useTicketDetail(id);
  const notes = useTicketNotes(id);
  const transition = useTransition(id);

  const [confirmClose, setConfirmClose] = useState(false);
  const [confirmLink, setConfirmLink] = useState(false);
  const [link, setLink] = useState<{ url: string; expiresInSecs: number } | null>(null);
  const [drawer, setDrawer] = useState(false);

  const magic = useMutation({
    mutationFn: () => ticketsApi.magicLinkFor(id),
    onSuccess: (data) => setLink({ url: data.url, expiresInSecs: data.expires_in_secs }),
    onError: (error) => toast.show({ title: extractApiError(error, 'Could not create the link'), tone: 'error' }),
  });

  const ticket = query.data;

  if (!ticket && query.isError) {
    return (
      <div className={styles.state}>
        <ErrorState
          title="Couldn't load that ticket."
          body="It may have been closed or moved."
          onRetry={() => void queryClient.invalidateQueries({ queryKey: ['ticket', id] })}
        />
      </div>
    );
  }

  if (!ticket) {
    return (
      <div className={styles.root} aria-busy="true">
        <div className={styles.header}>
          <Skeleton shape="circle" width="space-7" height="space-7" />
          <Skeleton width="space-12" height="space-6" />
        </div>
        <div className={styles.scroll}>
          <div className={styles.skeletonBody}>
            <Skeleton width="space-12" height="space-5" />
            <Skeleton width="space-11" height="space-5" />
            <Skeleton width="space-12" height="space-9" />
          </div>
        </div>
      </div>
    );
  }

  const client = clientName(ticket);
  const placeholder = query.isPlaceholderData;
  const urgent = isUrgentTicket(ticket);
  const closed = ticket.status === 'closed';

  const controls = (stacked: boolean, afterAction?: () => void) =>
    isDesk ? (
      <TicketControls
        status={ticket.status}
        pending={transition.isPending}
        stacked={stacked}
        onAction={(action) => {
          transition.mutate(action);
          afterAction?.();
        }}
        onRequestClose={() => {
          afterAction?.();
          setConfirmClose(true);
        }}
        onRequestMagicLink={() => {
          afterAction?.();
          setConfirmLink(true);
        }}
      />
    ) : null;

  const details = (
    <div className={styles.details}>
      <Properties ticket={ticket} client={client} isDesk={isDesk} />
      {isDesk && <InternalNotes notes={notes.data ?? []} />}
    </div>
  );

  const header = mobile ? (
    <header className={styles.headerMobile}>
      <IconButton icon={ArrowLeft} label="Back to tickets" onClick={() => navigate('/tickets')} />
      <span className={styles.shape} style={{ ...vars }}>
        <StatusShape kind="ticket" status={ticket.status} />
      </span>
      <h1 className={styles.titleMobile} style={{ ...vars }}>
        {ticket.title}
      </h1>
      <IconButton icon={Ellipsis} label="Actions" onClick={() => setDrawer(true)} />
    </header>
  ) : (
    <header className={styles.header}>
      <span className={styles.shape} style={{ ...vars }}>
        <StatusBadge kind="ticket" status={ticket.status} />
      </span>
      <div className={styles.heading}>
        <h1 className={styles.title} style={{ ...vars }}>
          {ticket.title}
        </h1>
        <p className={styles.sub}>
          {client}
          {ticket.sub_client_name ? `, ${ticket.sub_client_name}` : ''}
        </p>
      </div>
      {!closed && (
        <span className={styles.clock} style={{ ...vars }}>
          <SlaOdometer dueDate={ticket.due_date} estimatedCompletion={ticket.estimated_completion} size="md" urgent={urgent} />
        </span>
      )}
      {!wide && (
        <Popover label="Ticket details" trigger={<Info aria-hidden="true" />} size="sm" align="end">
          {details}
        </Popover>
      )}
      <div className={styles.controls}>{controls(false)}</div>
    </header>
  );

  return (
    <div className={styles.root} data-pane="detail">
      {header}
      <div className={styles.scroll}>
        <div className={styles.body} data-wide={wide ? '' : undefined}>
          <div className={styles.main}>
            {mobile && !closed && (
              <div className={styles.mobileMeta}>
                <StatusBadge kind="ticket" status={ticket.status} />
                <SlaOdometer dueDate={ticket.due_date} estimatedCompletion={ticket.estimated_completion} size="md" urgent={urgent} />
              </div>
            )}
            {ticket.description && (
              <section className={styles.request} aria-label="Request">
                <div className={styles.markdown}>
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{ticket.description}</ReactMarkdown>
                </div>
              </section>
            )}
            {placeholder ? (
              <div className={styles.loadingThread} aria-busy="true">
                <Skeleton width="space-11" height="space-5" />
                <Skeleton width="space-12" height="space-5" />
              </div>
            ) : (
              <Thread thread={ticket.thread} />
            )}
          </div>
          {wide && <aside className={styles.aside} aria-label="Ticket properties">{details}</aside>}
        </div>
      </div>
      <div className={styles.composer}>
        <Composer key={ticket.id} ticketId={ticket.id} status={ticket.status} isDesk={isDesk} />
      </div>

      <ConfirmDialog
        title="Close this ticket?"
        body="Clients can still reply to reopen it."
        confirmLabel="Close ticket"
        tone="danger"
        open={confirmClose}
        onOpenChange={setConfirmClose}
        onConfirm={async () => {
          await transition.mutateAsync('close').catch(() => undefined);
        }}
      />
      <ConfirmDialog
        title="Generate access link for this ticket?"
        body="Anyone who opens this link can view and reply to this ticket as the client, for up to 24h. Only share it with the client themselves."
        confirmLabel="Generate link"
        open={confirmLink}
        onOpenChange={setConfirmLink}
        onConfirm={async () => {
          await magic.mutateAsync().catch(() => undefined);
        }}
      />
      {mobile && (
        <Drawer title="Actions" side="bottom" open={drawer} onOpenChange={setDrawer}>
          <div className={styles.drawerBody}>
            {controls(true, () => setDrawer(false))}
            {details}
          </div>
        </Drawer>
      )}
      {link && (
        <MagicLinkModal
          url={link.url}
          expiresInSecs={link.expiresInSecs}
          scope="ticket"
          ticketId={ticket.id.slice(0, 8)}
          onClose={() => setLink(null)}
          onRegenerate={async () => {
            const data = await ticketsApi.magicLinkFor(id);
            setLink({ url: data.url, expiresInSecs: data.expires_in_secs });
          }}
        />
      )}
    </div>
  );
}
