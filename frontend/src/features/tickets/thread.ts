import type { InternalNote, ThreadEntry } from '../../api/types';

export type ThreadItem =
  | { kind: 'message'; id: string; at: string; entry: ThreadEntry }
  | { kind: 'note'; id: string; at: string; note: InternalNote };

export function buildThread(messages: ThreadEntry[], notes: InternalNote[], includeNotes: boolean): ThreadItem[] {
  const items: ThreadItem[] = messages.map((entry) => ({ kind: 'message', id: entry.id, at: entry.created_at, entry }));
  if (includeNotes) for (const note of notes) items.push({ kind: 'note', id: note.id, at: note.created_at, note });
  return items.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
}
