import { useMutation } from '@tanstack/react-query';
import { Paperclip } from 'lucide-react';
import { tickets as ticketsApi } from '../../api/tickets';
import type { ThreadEntry } from '../../api/types';
import { Avatar } from '../../shared/ui/Avatar';
import { toast } from '../../shared/ui/toast';
import { DateText } from '../../shared/ui/values/DateText';
import { attachmentName, downloadBlob, extractApiError } from '../../utils/format';
import styles from './Thread.module.css';

const ROLE_LABEL: Record<ThreadEntry['sender_role'], string> = {
  desk: 'Desk',
  client: 'Client',
  unknown: 'Former user',
};

export function Thread({ thread }: { thread: ThreadEntry[] }) {
  const download = useMutation({
    mutationFn: async (path: string) => {
      const blob = await ticketsApi.downloadAttachment(path);
      downloadBlob(blob, attachmentName(path));
    },
    onError: (error) => toast.show({ title: extractApiError(error, 'Could not download the file'), tone: 'error' }),
  });

  if (thread.length === 0) {
    return <p className={styles.empty}>No messages yet. The description above is everything.</p>;
  }

  return (
    <ol className={styles.thread} aria-label="Conversation">
      {thread.map((m) => (
        <li key={m.id} className={styles.message} data-role={m.sender_role}>
          <Avatar name={m.sender_name} size="sm" />
          <div className={styles.main}>
            <div className={styles.head}>
              <span className={styles.name}>{m.sender_name}</span>
              <span className={styles.role}>{ROLE_LABEL[m.sender_role]}</span>
              <DateText value={m.created_at} mode="relative" />
            </div>
            <p className={styles.body}>{m.body}</p>
            {m.attachment_path && (
              <button
                type="button"
                className={styles.attachment}
                disabled={download.isPending}
                onClick={() => download.mutate(m.attachment_path!)}
              >
                <Paperclip className={styles.clip} aria-hidden="true" />
                {attachmentName(m.attachment_path)}
              </button>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
