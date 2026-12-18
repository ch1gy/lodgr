import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderUi } from './testing';
import { Toaster } from './Toaster';
import { toast } from './toast';
import { Button } from './Button';

describe('toast', () => {
  it('shows a toast carrying its tone, with an action that runs once', async () => {
    const undo = vi.fn();
    renderUi(
      <Toaster>
        <Button onClick={() => toast.show({ title: 'Ticket resolved', tone: 'error', action: { label: 'Undo', onClick: undo } })}>Fire</Button>
      </Toaster>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Fire' }));
    const root = await screen.findByTestId('toast');
    expect(root.getAttribute('data-tone')).toBe('error');
    expect(root.textContent).toContain('Ticket resolved');
    await userEvent.click(screen.getByText('Undo'));
    expect(undo).toHaveBeenCalledTimes(1);
  });
});
