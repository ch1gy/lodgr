import { useRef, useState, type RefObject } from 'react';
import { Button } from '../../shared/ui/Button';
import { FileAttach } from '../../shared/ui/FileAttach';
import { Kbd } from '../../shared/ui/Kbd';
import { Tabs } from '../../shared/ui/Tabs';
import { TextArea } from '../../shared/ui/TextArea';
import styles from './Composer.module.css';

export type ComposerMode = 'reply' | 'note';

export interface ComposerProps {
  isDesk: boolean;
  closed: boolean;
  onReply: (body: string, file: File | null) => Promise<unknown>;
  onNote: (body: string) => Promise<unknown>;
  textareaRef?: RefObject<HTMLTextAreaElement>;
}

export function Composer({ isDesk, closed, onReply, onNote, textareaRef }: ComposerProps) {
  const [mode, setMode] = useState<ComposerMode>('reply');
  const [body, setBody] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const inFlight = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);

  const isNote = mode === 'note';
  const canSend = isNote ? body.trim().length > 0 : body.trim().length > 0 || file !== null;

  const submit = async () => {
    if (inFlight.current || !canSend) return;
    inFlight.current = true;
    setSending(true);
    try {
      if (isNote) await onNote(body.trim());
      else await onReply(body.trim(), file);
      setBody('');
      setFile(null);
    } catch {
      return;
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  };

  const tabs = [
    { value: 'reply', label: isDesk ? 'Reply to client' : 'Reply to desk' },
    ...(isDesk ? [{ value: 'note', label: 'Internal note' }] : []),
  ];

  return (
    <section className={styles.root} data-mode={mode}>
      {closed && <p className={styles.caution}>Replying will reopen this ticket.</p>}
      <form
        ref={formRef}
        aria-label="Reply"
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <Tabs label="Message type" items={tabs} value={mode} onValueChange={(v) => setMode(v as ComposerMode)} />
        {isNote && <p className={styles.caution}>Clients never see internal notes.</p>}
        <TextArea
          ref={textareaRef}
          label={isNote ? 'Internal note' : 'Reply'}
          hideLabel
          placeholder={isNote ? 'A note for the desk only.' : 'Write a reply…'}
          minRows={5}
          maxRows={14}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onModEnter={() => formRef.current?.requestSubmit()}
        />
        <div className={styles.bar}>
          {!isNote && <FileAttach file={file} onFileChange={setFile} />}
          <span className={styles.spacer} />
          <span className={styles.hint}>
            <Kbd keys={['Mod', 'Enter']} />
          </span>
          <Button type="submit" variant="primary" pending={sending} disabled={!canSend}>
            {sending ? 'Sending' : isNote ? 'Save note' : 'Send reply'}
          </Button>
        </div>
      </form>
    </section>
  );
}
