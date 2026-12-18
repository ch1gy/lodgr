export function dueTimestamp(dueDate: string | null, estimatedCompletion?: string | null): number | null {
  const target = dueDate ?? estimatedCompletion ?? null;
  if (!target) return null;
  const ms = new Date(target).getTime();
  return Number.isNaN(ms) ? null : ms;
}
