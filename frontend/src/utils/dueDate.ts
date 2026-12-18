export function dueTimestamp(due: string): number {
  return new Date(due).getTime();
}
