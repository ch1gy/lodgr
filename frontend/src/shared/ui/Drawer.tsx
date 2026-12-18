import type { ReactNode } from 'react';
import { Drawer as BaseDrawer } from '@base-ui/react/drawer';
import { X } from 'lucide-react';
import { IconButton } from './IconButton';
import { cx } from './cx';
import styles from './Drawer.module.css';

export type DrawerSide = 'bottom' | 'left' | 'right';

export interface DrawerProps {
  title: string;
  description?: string;
  side?: DrawerSide;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  snapPoints?: Array<number | string>;
  footer?: ReactNode;
  tall?: boolean;
  children?: ReactNode;
}

const SWIPE = { bottom: 'down', left: 'left', right: 'right' } as const;

export function Drawer({ title, description, side = 'right', open, onOpenChange, snapPoints, footer, tall = false, children }: DrawerProps) {
  return (
    <BaseDrawer.Root
      open={open}
      onOpenChange={(next) => onOpenChange(next)}
      swipeDirection={SWIPE[side]}
      snapPoints={snapPoints}
    >
      <BaseDrawer.Portal>
        <BaseDrawer.Backdrop className={styles.backdrop} />
        <BaseDrawer.Viewport className={cx(styles.viewport, styles[`viewport-${side}`])}>
          <BaseDrawer.Popup className={cx(styles.popup, styles[side], tall && styles.tall)}>
            <BaseDrawer.Content className={styles.content}>
              <div className={styles.header}>
                <BaseDrawer.Title className={styles.title}>{title}</BaseDrawer.Title>
                <BaseDrawer.Close render={<IconButton icon={X} label="Close" size="sm" />} />
              </div>
              {description && <BaseDrawer.Description className={styles.description}>{description}</BaseDrawer.Description>}
              <div className={styles.body}>{children}</div>
              {footer && <div className={styles.footer}>{footer}</div>}
            </BaseDrawer.Content>
          </BaseDrawer.Popup>
        </BaseDrawer.Viewport>
      </BaseDrawer.Portal>
    </BaseDrawer.Root>
  );
}
