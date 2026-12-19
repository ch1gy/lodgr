import { useMutation } from '@tanstack/react-query';
import { Paperclip } from 'lucide-react';
import { tickets as ticketsApi } from '../../api/tickets';
import type { InternalNote, ThreadEntry } from '../../api/types';
import { Button, DateText, PersonName, toast } from '../../shared/ui';
import { attachmentName, downloadBlob, extractApiError } from '../../utils/format';
import { buildThread } from './thread';
import styles from './Thread.module.css';

const ROLE_WORD = { desk: 'Desk', client: 'Client', unknown: 'Former user' } as const;

export interface ThreadProps {
  messages: ThreadEntry[];
  notes: InternalNote[];
  showNotes: boolean;
}

export function Thread({ messages, notes, showNotes }: ThreadProps) {
  const download = useMutation({
    mutationFn: async (path: string) => {
      const blob = await ticketsApi.downloadAttachment(path);
      downloadBlob(blob, attachmentName(path));
    },
    onError: (error) => toast.show({ title: extractApiError(error, 'Could not download the file'), tone: 'error' }),
  });

  const items = buildThread(messages, notes, showNotes);
  if (items.length === 0) return <p className={styles.empty}>No messages yet. The description above is everything.</p>;

  return (
    <ol className={styles.thread} aria-label="Conversation">
      {items.map((item) => {
        if (item.kind === 'note') {
          return (
            <li key={item.id} className={styles.note}>
              <p className={styles.noteLabel}>Internal note</p>
              <p className={styles.text}>{item.note.body}</p>
              <p className={styles.noteMeta}>
                <DateText value={item.note.created_at} mode="datetime" />
              </p>
            </li>
          );
        }
        const { entry } = item;
        const fromDesk = entry.sender_role === 'desk';
        return (
          <li key={item.id} className={styles.message} data-from={fromDesk ? 'desk' : 'client'}>
            <p className={styles.who}>
              <PersonName name={entry.sender_name} role={entry.sender_role} />
              {entry.sender_role !== 'desk' && <span>{ROLE_WORD[entry.sender_role]}</span>}
              <DateText value={entry.created_at} mode="datetime" />
            </p>
            <div className={styles.bubble}>
              <p className={styles.text}>{entry.body}</p>
              {entry.attachment_path && (
                <Button
                  size="sm"
                  icon={Paperclip}
                  disabled={download.isPending}
                  onClick={() => download.mutate(entry.attachment_path as string)}
                >
                  {attachmentName(entry.attachment_path)}
                </Button>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
