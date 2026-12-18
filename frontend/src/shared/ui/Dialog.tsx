import { useState, type ComponentProps, type ReactNode } from 'react';
import { Dialog as BaseDialog } from '@base-ui/react/dialog';
import { X } from 'lucide-react';
import { mobileQuery } from '../breakpoints';
import { useMediaQuery } from '../useMediaQuery';
import { ConfirmDialog } from './ConfirmDialog';
import { Drawer } from './Drawer';
import { IconButton } from './IconButton';
import { cx } from './cx';
import styles from './Dialog.module.css';

export interface DialogProps {
  title: string;
  description?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  size?: 'sm' | 'md' | 'lg';
  dirty?: boolean;
  hideTitle?: boolean;
  footer?: ReactNode;
  initialFocus?: ComponentProps<typeof BaseDialog.Popup>['initialFocus'];
  children?: ReactNode;
}

export function Dialog({
  title,
  description,
  open,
  onOpenChange,
  size = 'md',
  dirty = false,
  hideTitle = false,
  footer,
  initialFocus,
  children,
}: DialogProps) {
  const mobile = useMediaQuery(mobileQuery);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const request = (next: boolean) => {
    if (!next && dirty) setConfirmOpen(true);
    else onOpenChange(next);
  };

  const discard = (
    <ConfirmDialog
      title="Discard changes?"
      body="Your changes have not been saved."
      confirmLabel="Discard"
      cancelLabel="Keep editing"
      tone="danger"
      open={confirmOpen}
      onOpenChange={setConfirmOpen}
      onConfirm={() => onOpenChange(false)}
    />
  );

  return (
    <>
      {mobile ? (
        <Drawer title={title} description={description} side="bottom" open={open} onOpenChange={request} footer={footer}>
          {children}
        </Drawer>
      ) : (
        <BaseDialog.Root open={open} onOpenChange={(next) => request(next)}>
          <BaseDialog.Portal>
            <BaseDialog.Backdrop className={styles.backdrop} />
            <BaseDialog.Viewport className={styles.viewport}>
              <BaseDialog.Popup className={cx(styles.popup, styles[size], hideTitle && styles.bare)} initialFocus={initialFocus}>
                <div className={hideTitle ? styles.hiddenHeader : styles.header}>
                  <BaseDialog.Title className={styles.title}>{title}</BaseDialog.Title>
                  {!hideTitle && <BaseDialog.Close render={<IconButton icon={X} label="Close" size="sm" />} />}
                </div>
                {description && <BaseDialog.Description className={styles.description}>{description}</BaseDialog.Description>}
                <div className={styles.body}>{children}</div>
                {footer && <div className={styles.footer}>{footer}</div>}
              </BaseDialog.Popup>
            </BaseDialog.Viewport>
          </BaseDialog.Portal>
        </BaseDialog.Root>
      )}
      {discard}
    </>
  );
}
