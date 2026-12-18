import { Toast as BaseToast } from '@base-ui/react/toast';

export type ToastTone = 'info' | 'success' | 'error';

export interface ToastOptions {
  title: string;
  description?: string;
  tone?: ToastTone;
  timeout?: number;
  action?: { label: string; onClick: () => void };
}

export interface ToastData {
  tone: ToastTone;
}

const DEFAULT_TIMEOUT: Record<ToastTone, number> = { info: 2600, success: 2600, error: 6000 };

export const manager = BaseToast.createToastManager<ToastData>();

export const toast = {
  show(options: ToastOptions): string {
    const tone = options.tone ?? 'info';
    const id: string = manager.add({
      title: options.title,
      description: options.description,
      type: tone,
      timeout: options.timeout ?? DEFAULT_TIMEOUT[tone],
      priority: tone === 'error' ? 'high' : 'low',
      data: { tone },
      actionProps: options.action
        ? {
            children: options.action.label,
            onClick: () => {
              options.action?.onClick();
              manager.close(id);
            },
          }
        : undefined,
    });
    return id;
  },
  close(id?: string): void {
    manager.close(id);
  },
};
