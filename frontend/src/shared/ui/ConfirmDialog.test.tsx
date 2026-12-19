import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderUi } from './testing';
import { ConfirmDialog } from './ConfirmDialog';

function Harness({ withTarget }: { withTarget: boolean }) {
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<HTMLElement | null>(null);
  return (
    <>
      <button ref={(el) => setTarget(el)}>opener</button>
      <button onClick={() => setOpen(true)}>ask</button>
      <ConfirmDialog
        title="Sure?"
        body="Really."
        confirmLabel="Yes"
        open={open}
        onOpenChange={setOpen}
        onConfirm={() => {}}
        returnFocusTo={withTarget ? target : undefined}
      />
    </>
  );
}

describe('ConfirmDialog', () => {
  it('returns focus to the element it was told to', async () => {
    renderUi(<Harness withTarget />);
    await userEvent.click(screen.getByRole('button', { name: 'ask' }));
    await screen.findByRole('alertdialog', { name: 'Sure?' });
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'opener' })));
  });
});
