import { toast } from '../shared/ui/toast';

export interface ToastRequest {
  text: string;
  kind: 'info' | 'error';
}

type Listener = (t: ToastRequest) => void;

const listeners = new Set<Listener>();

export function subscribeToasts(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function emitToast(t: ToastRequest): void {
  toast.show({ title: t.text, tone: t.kind });
  listeners.forEach((fn) => fn(t));
}
