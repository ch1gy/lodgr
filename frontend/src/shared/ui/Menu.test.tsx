import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderUi } from './testing';
import { Menu } from './Menu';
import { Popover } from './Popover';
import { Tooltip } from './Tooltip';
import { Button } from './Button';

describe('Menu', () => {
  it('opens by its trigger name and runs the chosen action', async () => {
    const onSelect = vi.fn();
    renderUi(<Menu label="Row actions" items={[{ label: 'Archive', onSelect }, 'separator', { label: 'Delete', onSelect: () => {}, tone: 'danger' }]} />);
    await userEvent.click(screen.getByRole('button', { name: 'Row actions' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Archive' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0]).toBe(screen.getByRole('button', { name: 'Row actions' }));
  });
});

describe('Popover', () => {
  it('opens a named popup', async () => {
    renderUi(<Popover label="Filters" trigger="Filters">content</Popover>);
    await userEvent.click(screen.getByRole('button', { name: 'Filters' }));
    expect(await screen.findByText('content')).toBeTruthy();
  });
});

describe('Tooltip', () => {
  it('shows on keyboard focus', async () => {
    renderUi(<Tooltip content="More info"><Button>Trigger</Button></Tooltip>);
    await userEvent.tab();
    await waitFor(() => expect(screen.getAllByText('More info').length).toBeGreaterThan(0));
  });
});
