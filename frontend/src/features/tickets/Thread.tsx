import { Paperclip } from 'lucide-react';
import type { ThreadEntry } from '../../api/types';
import { Button } from '../../shared/ui/Button';
import { DateText } from '../../shared/ui/values/DateText';
import { PersonName } from '../../shared/ui/values/PersonName';
import { attachmentName } from '../../utils/format';
import styles from './Thread.module.css';

const ROLE_LABEL: Record<ThreadEntry['sender_role'], string> = {
  desk: 'From the desk',
  client: 'Client',
  unknown: 'Former user',
};

export interface ThreadProps {
  entries: ThreadEntry[];
  onDownload: (path: string) => void;
  downloading: boolean;
}

export function Thread({ entries, onDownload, downloading }: ThreadProps) {
  if (entries.length === 0) {
    return <p className={styles.empty}>No messages yet. The description above is everything.</p>;
  }
  return (
    <ol className={styles.thread} aria-label="Messages">
      {entries.map((entry, index) => (
        <li key={entry.id} className={styles.entry} data-from={entry.sender_role} style={{ '--i': index }}>
          <span className={styles.number}>{String(index + 1).padStart(2, '0')}</span>
          <div className={styles.body}>
            <div className={styles.head}>
              <PersonName name={entry.sender_name} role={entry.sender_role} />
              <span className={styles.role}>{ROLE_LABEL[entry.sender_role]}</span>
              <span className={styles.time}>
                <DateText value={entry.created_at} mode="datetime" />
              </span>
            </div>
            <p className={styles.text}>{entry.body}</p>
            {entry.attachment_path && (
              <Button
                variant="secondary"
                size="sm"
                icon={Paperclip}
                disabled={downloading}
                onClick={() => onDownload(entry.attachment_path as string)}
              >
                {attachmentName(entry.attachment_path)}
              </Button>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
