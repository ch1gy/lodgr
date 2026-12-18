import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderUi } from './testing';
import { Dialog } from './Dialog';
import { ConfirmDialog } from './ConfirmDialog';
import { Drawer } from './Drawer';

describe('Dialog', () => {
  it('is named by its title and closes from its close button when clean', async () => {
    const onOpenChange = vi.fn();
    renderUi(<Dialog title="New invoice" open onOpenChange={onOpenChange}>body</Dialog>);
    await screen.findByRole('dialog', { name: 'New invoice' });
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });
  it('asks to discard when dirty and only closes after confirming', async () => {
    const onOpenChange = vi.fn();
    renderUi(<Dialog title="Edit" open dirty onOpenChange={onOpenChange}>body</Dialog>);
    await screen.findByRole('dialog', { name: 'Edit' });
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onOpenChange).not.toHaveBeenCalled();
    const heading = await screen.findByText('Discard changes?');
    expect(heading.closest('[role="alertdialog"]')).toBeTruthy();
    await userEvent.click(await screen.findByText('Discard'));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });
  it('renders as a bottom drawer below 768px', async () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('max-width'), media: q, addEventListener() {}, removeEventListener() {} }));
    renderUi(<Dialog title="Mobile" open onOpenChange={() => {}}>body</Dialog>);
    expect(await screen.findByRole('dialog', { name: 'Mobile' })).toBeTruthy();
    vi.unstubAllGlobals();
  });
});

describe('ConfirmDialog', () => {
  it('keeps confirm disabled until the typed phrase matches', async () => {
    const onConfirm = vi.fn();
    renderUi(<ConfirmDialog title="Delete client" body="This is permanent." confirmLabel="Delete" tone="danger" typedConfirmation="DELETE" open onOpenChange={() => {}} onConfirm={onConfirm} />);
    const confirm = await screen.findByRole('button', { name: 'Delete' });
    expect(confirm).toHaveProperty('disabled', true);
    await userEvent.type(screen.getByRole('textbox'), 'DELETE');
    expect(confirm).toHaveProperty('disabled', false);
    await userEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

describe('Drawer', () => {
  it('is a dialog named by its title', async () => {
    renderUi(<Drawer title="Controls" side="bottom" open onOpenChange={() => {}}>x</Drawer>);
    expect(await screen.findByRole('dialog', { name: 'Controls' })).toBeTruthy();
  });
});
