import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CommandDialog, type CommandGroup } from './CommandDialog';
import { renderUi, expectNoA11yViolations } from './testing';

function Harness({ groups }: { groups: CommandGroup[] }) {
  const [query, setQuery] = useState('');
  return (
    <CommandDialog
      label="Command palette"
      placeholder="Search tickets, clients and invoices"
      emptyText="Nothing matches."
      open
      onOpenChange={() => {}}
      groups={groups}
      query={query}
      onQueryChange={setQuery}
    />
  );
}

function groups(onSelect: () => void): CommandGroup[] {
  return [
    {
      value: 'Tickets',
      items: [
        { id: 't1', label: 'Printer offline', detail: 'open', onSelect },
        { id: 't2', label: 'Website down', detail: 'acknowledged', onSelect: () => {} },
      ],
    },
    { value: 'Go to', items: [{ id: 'g1', label: 'Invoices', onSelect: () => {} }] },
  ];
}

describe('CommandDialog', () => {
  it('is a dialog named Command palette with a labelled search input', async () => {
    renderUi(<Harness groups={groups(() => {})} />);
    expect(await screen.findByRole('dialog', { name: 'Command palette' })).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Command palette' })).toBeTruthy();
  });

  it('filters by what is typed and shows the empty text on a miss', async () => {
    const user = userEvent.setup();
    renderUi(<Harness groups={groups(() => {})} />);
    const input = await screen.findByRole('combobox', { name: 'Command palette' });
    await user.type(input, 'printer');
    await waitFor(() => expect(screen.queryByText('Website down')).toBeNull());
    expect(screen.getByText('Printer offline')).toBeTruthy();
    await user.clear(input);
    await user.type(input, 'zzz');
    expect(await screen.findByText('Nothing matches.')).toBeTruthy();
  });

  it('runs the highlighted item on Enter', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    renderUi(<Harness groups={groups(onSelect)} />);
    const input = await screen.findByRole('combobox', { name: 'Command palette' });
    await user.type(input, 'printer{Enter}');
    await waitFor(() => expect(onSelect).toHaveBeenCalledTimes(1));
  });

  it('has no accessibility violations', async () => {
    const { baseElement } = renderUi(<Harness groups={groups(() => {})} />);
    await screen.findByRole('dialog', { name: 'Command palette' });
    await expectNoA11yViolations(baseElement);
  });
});
