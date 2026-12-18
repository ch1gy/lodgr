import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expectNoA11yViolations, renderUi } from './testing';
import { FilterBar } from './FilterBar';
import { Segmented } from './Segmented';
import { Tabs, TabPanel } from './Tabs';

describe('FilterBar', () => {
  it('is a group of pressed-state buttons with counts and keeps one selected', async () => {
    const onChange = vi.fn();
    const { container } = renderUi(
      <FilterBar label="Status" options={[{ value: 'all', label: 'All', count: 12 }, { value: 'open', label: 'Open', count: 3 }]} value="all" onValueChange={onChange} />,
    );
    expect(screen.getByRole('group', { name: 'Status' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /All/ }).getAttribute('aria-pressed')).toBe('true');
    await userEvent.click(screen.getByRole('button', { name: /Open/ }));
    expect(onChange).toHaveBeenCalledWith('open');
    await userEvent.click(screen.getByRole('button', { name: /Open/ }));
    await expectNoA11yViolations(container);
  });
});

describe('Segmented', () => {
  it('selects another option', async () => {
    const onChange = vi.fn();
    renderUi(<Segmented label="Sort" options={[{ value: 'new', label: 'Newest' }, { value: 'old', label: 'Oldest' }]} value="new" onValueChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Oldest' }));
    expect(onChange).toHaveBeenCalledWith('old');
  });
});

describe('Tabs', () => {
  it('gives tabs real aria-selected and shows the matching panel', async () => {
    const onChange = vi.fn();
    const { container } = renderUi(
      <Tabs label="Composer" items={[{ value: 'reply', label: 'Reply' }, { value: 'note', label: 'Internal note' }]} value="reply" onValueChange={onChange}>
        <TabPanel value="reply">reply panel</TabPanel>
        <TabPanel value="note">note panel</TabPanel>
      </Tabs>,
    );
    expect(screen.getByRole('tab', { name: 'Reply' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tabpanel').textContent).toBe('reply panel');
    await userEvent.click(screen.getByRole('tab', { name: 'Internal note' }));
    expect(onChange).toHaveBeenCalledWith('note');
    await expectNoA11yViolations(container);
  });
});
