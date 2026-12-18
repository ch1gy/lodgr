export interface PendingAction {
  start: () => void;
  cancel: () => void;
  flush: () => void;
  isPending: () => boolean;
}

export function createPendingAction(run: () => void, delayMs: number): PendingAction {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const fire = () => {
    if (timer === null) return;
    clearTimeout(timer);
    timer = null;
    run();
  };
  return {
    start() {
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(fire, delayMs);
    },
    cancel() {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    },
    flush: fire,
    isPending: () => timer !== null,
  };
}
