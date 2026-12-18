export type SlaBucket = 'hot' | 'warn' | 'ok' | 'over';

export const HOUR_MS = 3_600_000;
export const DAY_MS = 86_400_000;

export function slaTargetMs(dueDate: string | null, estimatedCompletion?: string | null): number | null {
  const target = dueDate ?? estimatedCompletion ?? null;
  if (!target) return null;
  const ms = new Date(target).getTime();
  return Number.isNaN(ms) ? null : ms;
}

export function slaBucket(msLeft: number): SlaBucket {
  if (msLeft < 0) return 'over';
  if (msLeft < HOUR_MS) return 'hot';
  if (msLeft < 6 * HOUR_MS) return 'warn';
  return 'ok';
}

export function formatSla(ms: number): { display: string; ticking: boolean } {
  const abs = Math.abs(ms);
  const totalSec = Math.floor(abs / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (abs < DAY_MS) {
    const pad = (n: number) => String(n).padStart(2, '0');
    return { display: `${pad(h)}:${pad(m)}:${pad(s)}`, ticking: true };
  }
  const days = Math.floor(abs / DAY_MS);
  return { display: `${days}d ${String(h % 24).padStart(2, '0')}h`, ticking: false };
}

export function slaLabel(ms: number): string {
  const { display } = formatSla(ms);
  return ms < 0 ? `SLA breached ${display} ago` : `${display} remaining`;
}

export function isUrgentOpen(priority: string, status: string): boolean {
  return priority === 'urgent' && status !== 'closed';
}
