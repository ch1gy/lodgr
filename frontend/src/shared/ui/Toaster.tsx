import type { ReactNode } from 'react';
import { Toast as BaseToast } from '@base-ui/react/toast';
import { X } from 'lucide-react';
import { manager, type ToastData } from './toast';
import styles from './Toaster.module.css';

function ToastList() {
  const { toasts } = BaseToast.useToastManager<ToastData>();
  return (
    <>
      {toasts.map((t) => (
        <BaseToast.Root key={t.id} toast={t} data-tone={t.data?.tone ?? 'info'} data-testid="toast" className={styles.root}>
          <BaseToast.Content className={styles.content}>
            <BaseToast.Title className={styles.title} />
            <BaseToast.Description className={styles.description} />
            {t.actionProps && <BaseToast.Action className={styles.action} />}
            <BaseToast.Close aria-label="Dismiss notification" className={styles.close}>
              <X className={styles.icon} />
            </BaseToast.Close>
          </BaseToast.Content>
        </BaseToast.Root>
      ))}
    </>
  );
}

export function Toaster({ children }: { children?: ReactNode }) {
  return (
    <BaseToast.Provider toastManager={manager} limit={4}>
      {children}
      <BaseToast.Portal>
        <BaseToast.Viewport className={styles.viewport}>
          <ToastList />
        </BaseToast.Viewport>
      </BaseToast.Portal>
    </BaseToast.Provider>
  );
}
