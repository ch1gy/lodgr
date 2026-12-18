export type SlaBucket = 'ok' | 'warn' | 'hot' | 'over';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export function slaBucket(msLeft: number): SlaBucket {
  if (msLeft < 0) return 'over';
  if (msLeft < HOUR) return 'hot';
  if (msLeft < 6 * HOUR) return 'warn';
  return 'ok';
}

export function formatSla(ms: number): { display: string; ticks: boolean } {
  const abs = Math.abs(ms);
  const totalSeconds = Math.floor(abs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (abs < DAY) return { display: `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`, ticks: true };
  return { display: `${Math.floor(abs / DAY)}d ${pad(hours % 24)}h`, ticks: false };
}

export function slaLabel(ms: number, display: string): string {
  return ms < 0 ? `SLA breached ${display} ago` : `${display} remaining`;
}
