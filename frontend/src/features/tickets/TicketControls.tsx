import { Link2, Pause, RotateCcw, Check, X } from 'lucide-react';
import type { TicketStatus } from '../../api/types';
import { Button } from '../../shared/ui/Button';
import { Menu } from '../../shared/ui/Menu';
import { allowedActions, type TicketAction } from '../../utils/ticketTransitions';
import styles from './TicketControls.module.css';

export interface TicketControlsProps {
  status: TicketStatus;
  pending: boolean;
  stacked?: boolean;
  onAction: (action: TicketAction) => void;
  onRequestClose: () => void;
  onRequestMagicLink: () => void;
}

export function TicketControls({ status, pending, stacked = false, onAction, onRequestClose, onRequestMagicLink }: TicketControlsProps) {
  const can = allowedActions(status);
  return (
    <div className={styles.root} data-stacked={stacked ? '' : undefined}>
      {can.ack && (
        <Button variant="primary" size="sm" icon={Check} disabled={pending} onClick={() => onAction('ack')}>
          Acknowledge
        </Button>
      )}
      {can.pend && (
        <Button size="sm" icon={Pause} disabled={pending} onClick={() => onAction('pend')}>
          Pend on client
        </Button>
      )}
      {can.close && (
        <Button size="sm" icon={X} disabled={pending} onClick={onRequestClose}>
          Close ticket
        </Button>
      )}
      {can.reopen && (
        <Button size="sm" icon={RotateCcw} disabled={pending} onClick={() => onAction('reopen')}>
          Reopen ticket
        </Button>
      )}
      {stacked ? (
        <Button size="sm" icon={Link2} onClick={onRequestMagicLink}>
          Magic link for client
        </Button>
      ) : (
        <Menu
          label="More ticket actions"
          size="sm"
          items={[{ label: 'Magic link for client', icon: Link2, onSelect: onRequestMagicLink }]}
        />
      )}
    </div>
  );
}
