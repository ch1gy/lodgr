import { useRef, useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { tickets as ticketsApi } from '../../api/tickets';
import type { TicketStatus } from '../../api/types';
import { Button } from '../../shared/ui/Button';
import { FileAttach } from '../../shared/ui/FileAttach';
import { Kbd } from '../../shared/ui/Kbd';
import { Tabs } from '../../shared/ui/Tabs';
import { TextArea } from '../../shared/ui/TextArea';
import { toast } from '../../shared/ui/toast';
import { extractApiError } from '../../utils/format';
import styles from './Composer.module.css';

type Mode = 'reply' | 'note';

export interface ComposerProps {
  ticketId: string;
  status: TicketStatus;
  isDesk: boolean;
}

export function Composer({ ticketId, status, isDesk }: ComposerProps) {
  const queryClient = useQueryClient();
  const [mode, setMode] = useState<Mode>('reply');
  const [body, setBody] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const inFlight = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);

  const send = useMutation({
    mutationFn: async (vars: { mode: Mode; body: string; file: File | null }) => {
      if (vars.mode === 'reply') await ticketsApi.postMessage(ticketId, vars.body, vars.file ?? undefined);
      else await ticketsApi.addNote(ticketId, vars.body);
    },
    onSuccess: (_, vars) => {
      setBody('');
      setFile(null);
      void queryClient.invalidateQueries({ queryKey: vars.mode === 'reply' ? ['ticket', ticketId] : ['notes', ticketId] });
      if (vars.mode === 'reply') void queryClient.invalidateQueries({ queryKey: ['tickets'] });
    },
    onError: (error, vars) =>
      toast.show({
        title: extractApiError(error, vars.mode === 'reply' ? 'Could not send the reply' : 'Could not save the note'),
        tone: 'error',
      }),
    onSettled: () => {
      inFlight.current = false;
    },
  });

  const trimmed = body.trim();
  const isNote = mode === 'note';

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!trimmed || inFlight.current) return;
    inFlight.current = true;
    send.mutate({ mode, body: trimmed, file: isNote ? null : file });
  };

  return (
    <form ref={formRef} className={styles.root} aria-label={isNote ? 'Note composer' : 'Reply composer'} onSubmit={submit} data-mode={mode}>
      {isDesk ? (
        <Tabs
          label="Composer mode"
          items={[
            { value: 'reply', label: 'Reply' },
            { value: 'note', label: 'Note' },
          ]}
          value={mode}
          onValueChange={(value) => setMode(value === 'note' ? 'note' : 'reply')}
        />
      ) : null}
      {isNote && <p className={styles.hint}>Internal note. Clients never see it.</p>}
      {!isNote && status === 'closed' && <p className={styles.hint}>Replying will reopen this ticket.</p>}
      <TextArea
        label={isNote ? 'Note' : 'Reply'}
        hideLabel
        placeholder={isNote ? 'Write a note for the desk' : 'Write a reply'}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        minRows={3}
        maxRows={12}
        onModEnter={() => formRef.current?.requestSubmit()}
      />
      <div className={styles.actions}>
        {!isNote && <FileAttach file={file} onFileChange={setFile} />}
        <span className={styles.spacer} />
        <span className={styles.hintKeys}>
          <Kbd keys={['Mod', 'Enter']} />
        </span>
        <Button type="submit" variant="primary" pending={send.isPending} disabled={!trimmed}>
          {send.isPending ? 'Sending' : isNote ? 'Save note' : 'Send reply'}
        </Button>
      </div>
    </form>
  );
}
