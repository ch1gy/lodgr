import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CommandDialog, type CommandGroup } from './CommandDialog';
import { renderUi, expectNoA11yViolations } from './testing';

function Harness({ onPick }: { onPick: (id: string) => void }) {
  const [query, setQuery] = useState('');
  const groups: CommandGroup[] = [
    {
      value: 'Tickets',
      items: [
        { id: 't1', label: 'Printer offline', detail: 'abc12345', onSelect: () => onPick('t1') },
        { id: 't2', label: 'Website down', onSelect: () => onPick('t2') },
      ],
    },
    { value: 'Actions', items: [{ id: 'a1', label: 'Switch theme', onSelect: () => onPick('a1') }] },
  ].map((g) => ({ ...g, items: g.items.filter((i) => i.label.toLowerCase().includes(query.toLowerCase())) })).filter((g) => g.items.length > 0);
  return (
    <CommandDialog
      title="Command palette"
      open
      onOpenChange={() => {}}
      query={query}
      onQueryChange={setQuery}
      placeholder="Search"
      groups={groups}
      emptyText={(q) => `No results for "${q}"`}
    />
  );
}

describe('CommandDialog', () => {
  it('lists grouped results as options and opens the first with Enter', async () => {
    const onPick = vi.fn();
    const user = userEvent.setup();
    renderUi(<Harness onPick={onPick} />);
    expect(await screen.findAllByRole('option')).toHaveLength(3);
    await user.keyboard('{Enter}');
    expect(onPick).toHaveBeenCalledWith('t1');
  });

  it('moves with the arrow keys', async () => {
    const onPick = vi.fn();
    const user = userEvent.setup();
    renderUi(<Harness onPick={onPick} />);
    await screen.findAllByRole('option');
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onPick).toHaveBeenCalledWith('t2');
  });

  it('filters as you type and says when nothing matches', async () => {
    const user = userEvent.setup();
    renderUi(<Harness onPick={() => {}} />);
    await user.type(await screen.findByRole('combobox', { name: 'Command palette' }), 'zzz');
    expect(await screen.findByText('No results for "zzz"')).toBeTruthy();
  });

  it('has no accessibility violations', async () => {
    renderUi(<Harness onPick={() => {}} />);
    await screen.findAllByRole('option');
    await expectNoA11yViolations(document.body);
  });
});
