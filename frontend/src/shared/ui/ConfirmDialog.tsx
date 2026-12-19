import { useState } from 'react';
import { AlertDialog } from '@base-ui/react/alert-dialog';
import { Button } from './Button';
import { TextField } from './TextField';
import styles from './ConfirmDialog.module.css';

export interface ConfirmDialogProps {
  title: string;
  body: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'default' | 'danger';
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => Promise<void> | void;
  pending?: boolean;
  typedConfirmation?: string;
  returnFocusTo?: HTMLElement | null;
}

export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'default',
  open,
  onOpenChange,
  onConfirm,
  pending = false,
  typedConfirmation,
  returnFocusTo,
}: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false);
  const [typed, setTyped] = useState('');
  const blocked = typedConfirmation !== undefined && typed !== typedConfirmation;

  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
      onOpenChange(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) setTyped('');
        onOpenChange(next);
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className={styles.backdrop} />
        <AlertDialog.Viewport className={styles.viewport}>
          <AlertDialog.Popup className={styles.popup} finalFocus={returnFocusTo ? () => returnFocusTo : undefined}>
            <AlertDialog.Title className={styles.title}>{title}</AlertDialog.Title>
            <AlertDialog.Description className={styles.body}>{body}</AlertDialog.Description>
            {typedConfirmation !== undefined && (
              <TextField
                label={`Type ${typedConfirmation} to confirm`}
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
              />
            )}
            <div className={styles.actions}>
              <AlertDialog.Close render={<Button variant="secondary">{cancelLabel}</Button>} />
              <Button
                variant={tone === 'danger' ? 'danger' : 'primary'}
                pending={pending || busy}
                disabled={blocked}
                onClick={confirm}
              >
                {confirmLabel}
              </Button>
            </div>
          </AlertDialog.Popup>
        </AlertDialog.Viewport>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
