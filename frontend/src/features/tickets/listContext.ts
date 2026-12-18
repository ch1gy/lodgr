let visible: string[] = [];

export function publishVisibleTicketIds(ids: string[]): void {
  visible = ids;
}

export function visibleTicketIds(): string[] {
  return visible;
}

export function neighbours(ids: string[], current: string): { previous: string | null; next: string | null } {
  const index = ids.indexOf(current);
  if (index === -1) return { previous: null, next: null };
  return { previous: ids[index - 1] ?? null, next: ids[index + 1] ?? null };
}
