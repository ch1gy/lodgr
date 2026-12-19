import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { tickets as ticketsApi } from '../../api/tickets';
import type { TicketResponse } from '../../api/types';
import { mobileQuery } from '../../shared/breakpoints';
import { MagicLinkModal } from '../../shared/legacy/modals';
import { useMediaQuery } from '../../shared/useMediaQuery';
import { Button, ConfirmDialog, Menu, toast } from '../../shared/ui';
import { extractApiError } from '../../utils/format';
import { allowedTransitions, type Transition } from './ticketList';
import styles from './TicketControls.module.css';

export function TicketControls({ ticket }: { ticket: TicketResponse }) {
  const qc = useQueryClient();
  const mobile = useMediaQuery(mobileQuery);
  const [confirmClose, setConfirmClose] = useState(false);
  const [confirmLink, setConfirmLink] = useState(false);
  const [link, setLink] = useState<{ url: string; expiresInSecs: number } | null>(null);
  const can = useMemo(() => allowedTransitions(ticket.status), [ticket.status]);

  const transition = useMutation({
    mutationFn: (kind: Transition) =>
      kind === 'ack'
        ? ticketsApi.ack(ticket.id)
        : kind === 'pend'
          ? ticketsApi.pend(ticket.id)
          : kind === 'reopen'
            ? ticketsApi.reopen(ticket.id)
            : ticketsApi.close(ticket.id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['ticket', ticket.id] });
      void qc.invalidateQueries({ queryKey: ['tickets'] });
    },
    onError: (error) => toast.show({ title: extractApiError(error, 'Could not update the ticket'), tone: 'error' }),
  });

  const magic = useMutation({
    mutationFn: () => ticketsApi.magicLinkFor(ticket.id),
    onSuccess: (data) => setLink({ url: data.url, expiresInSecs: data.expires_in_secs }),
    onError: (error) => toast.show({ title: extractApiError(error, 'Could not create the link'), tone: 'error' }),
  });

  const busy = transition.isPending;

  return (
    <>
      {mobile ? (
        <Menu
          label="Ticket actions"
          trigger="Actions"
          variant="secondary"
          className={styles.menu}
          items={[
            { label: 'Acknowledge', disabled: !can.ack || busy, onSelect: () => transition.mutate('ack') },
            { label: 'Pend on client', disabled: !can.pend || busy, onSelect: () => transition.mutate('pend') },
            { label: 'Close ticket', tone: 'danger', disabled: !can.close || busy, onSelect: () => setConfirmClose(true) },
            { label: 'Reopen ticket', disabled: !can.reopen || busy, onSelect: () => transition.mutate('reopen') },
            'separator',
            { label: 'Magic link for client', disabled: magic.isPending, onSelect: () => setConfirmLink(true) },
          ]}
        />
      ) : (
        <div className={styles.row} role="group" aria-label="Ticket actions">
          <Button disabled={!can.ack || busy} onClick={() => transition.mutate('ack')}>
            Acknowledge
          </Button>
          <Button disabled={!can.pend || busy} onClick={() => transition.mutate('pend')}>
            Pend on client
          </Button>
          <Button disabled={!can.close || busy} onClick={() => setConfirmClose(true)}>
            Close ticket
          </Button>
          <Button disabled={!can.reopen || busy} onClick={() => transition.mutate('reopen')}>
            Reopen ticket
          </Button>
          <Button pending={magic.isPending} onClick={() => setConfirmLink(true)}>
            Magic link for client
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        title="Close this ticket?"
        body="Clients can still reply to reopen it."
        confirmLabel="Close ticket"
        tone="danger"
        onConfirm={async () => {
          await transition.mutateAsync('close').catch(() => undefined);
        }}
      />
      <ConfirmDialog
        open={confirmLink}
        onOpenChange={setConfirmLink}
        title="Generate access link for this ticket?"
        body="Anyone who opens this link can view and reply to this ticket as the client, for up to 24h. Only share it with the client themselves."
        confirmLabel="Generate link"
        onConfirm={async () => {
          await magic.mutateAsync().catch(() => undefined);
        }}
      />
      {link && (
        <MagicLinkModal
          url={link.url}
          expiresInSecs={link.expiresInSecs}
          scope="ticket"
          ticketId={ticket.id.slice(0, 8)}
          onClose={() => setLink(null)}
          onRegenerate={async () => {
            const data = await ticketsApi.magicLinkFor(ticket.id);
            setLink({ url: data.url, expiresInSecs: data.expires_in_secs });
          }}
        />
      )}
    </>
  );
}
