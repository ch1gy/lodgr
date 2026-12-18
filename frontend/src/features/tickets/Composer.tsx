import { useRef, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { tickets as ticketsApi } from '../../api/tickets';
import { Button, FileAttach, Kbd, Tabs, TextArea, toast } from '../../shared/ui';
import { extractApiError } from '../../utils/format';
import styles from './Composer.module.css';

type Mode = 'reply' | 'note';

export interface ComposerProps {
  ticketId: string;
  isDesk: boolean;
  closed: boolean;
}

export function Composer({ ticketId, isDesk, closed }: ComposerProps) {
  const qc = useQueryClient();
  const [mode, setMode] = useState<Mode>('reply');
  const [body, setBody] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const sending = useRef(false);

  const reply = useMutation({
    mutationFn: (vars: { text: string; attachment: File | null }) =>
      ticketsApi.postMessage(ticketId, vars.text, vars.attachment ?? undefined),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['ticket', ticketId] });
      void qc.invalidateQueries({ queryKey: ['tickets'] });
    },
  });

  const note = useMutation({
    mutationFn: (text: string) => ticketsApi.addNote(ticketId, text),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['notes', ticketId] });
    },
  });

  const trimmed = body.trim();
  const canSend = mode === 'note' ? trimmed !== '' : trimmed !== '' || file !== null;
  const busy = reply.isPending || note.isPending;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (sending.current || !canSend) return;
    sending.current = true;
    try {
      if (mode === 'note') await note.mutateAsync(trimmed);
      else await reply.mutateAsync({ text: trimmed, attachment: file });
      setBody('');
      setFile(null);
    } catch (error) {
      toast.show({ title: extractApiError(error, 'Could not send'), tone: 'error' });
    } finally {
      sending.current = false;
    }
  };

  return (
    <div className={styles.dock}>
      {closed && mode === 'reply' && <p className={styles.notice}>Replying will reopen this ticket.</p>}
      <form ref={formRef} className={styles.form} aria-label="Reply" onSubmit={submit}>
        {isDesk && (
          <Tabs
            label="Composer mode"
            items={[
              { value: 'reply', label: 'Reply' },
              { value: 'note', label: 'Internal note' },
            ]}
            value={mode}
            onValueChange={(v) => setMode(v as Mode)}
          />
        )}
        <TextArea
          label={mode === 'note' ? 'Internal note text' : 'Reply text'}
          hideLabel
          placeholder={mode === 'note' ? 'A note for the desk' : isDesk ? 'Write a reply to the client' : 'Write a reply'}
          value={body}
          minRows={2}
          maxRows={8}
          onChange={(e) => setBody(e.target.value)}
          onModEnter={() => formRef.current?.requestSubmit()}
        />
        {mode === 'note' && <p className={styles.hint}>Clients never see internal notes.</p>}
        <div className={styles.bar}>
          <div className={styles.attach}>
            {mode === 'reply' && <FileAttach file={file} onFileChange={setFile} />}
          </div>
          <span className={styles.keys}>
            <Kbd keys={['Mod', 'Enter']} />
          </span>
          <Button type="submit" variant="primary" disabled={!canSend} pending={busy}>
            {mode === 'note' ? 'Save note' : 'Send reply'}
          </Button>
        </div>
      </form>
    </div>
  );
}
