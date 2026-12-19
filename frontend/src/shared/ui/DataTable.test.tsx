import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { CSPProvider } from '@base-ui/react/csp-provider';
import { MemoryRouter } from 'react-router-dom';
import userEvent from '@testing-library/user-event';
import { expectNoA11yViolations, renderUi } from './testing';
import { DataTable } from './DataTable';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { Skeleton } from './Skeleton';
import { Avatar } from './Avatar';
import { Kbd } from './Kbd';
import { VisuallyHidden } from './VisuallyHidden';

interface Row { id: string; name: string; total: number }
const rows: Row[] = [{ id: 'r1', name: 'Ada', total: 5 }, { id: 'r2', name: 'Bob', total: 9 }];
const columns = [
  { id: 'name', header: 'Name', cell: (r: Row) => r.name, align: 'start' as const, width: '12rem', sortable: true },
  { id: 'total', header: 'Total', cell: (r: Row) => r.total, align: 'end' as const, width: '6rem' },
];

describe('DataTable', () => {
  it('is a real table with a caption, a colgroup and an expand toggle wired with aria', async () => {
    const { container } = renderUi(
      <DataTable caption="Invoices" columns={columns} rows={rows} getRowId={(r) => r.id} empty="none" loading={false}
        expandable={{ mode: 'inline', label: (r) => 'Expand ' + r.name, renderDetail: (r) => 'detail for ' + r.name }} />,
    );
    expect(screen.getByRole('table', { name: 'Invoices' })).toBeTruthy();
    expect(container.querySelectorAll('colgroup col').length).toBe(2);
    const toggle = screen.getByRole('button', { name: 'Expand Ada' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    await userEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById(toggle.getAttribute('aria-controls') ?? '')?.textContent).toBe('detail for Ada');
    await expectNoA11yViolations(container);
  });
  it('reports sort changes and sets aria-sort', async () => {
    const onSortChange = vi.fn();
    renderUi(<DataTable caption="T" columns={columns} rows={rows} getRowId={(r) => r.id} empty="none" loading={false} sort={{ columnId: 'name', direction: 'asc' }} onSortChange={onSortChange} />);
    expect(screen.getByRole('columnheader', { name: 'Name' }).getAttribute('aria-sort')).toBe('ascending');
    await userEvent.click(screen.getByRole('button', { name: /Name/ }));
    expect(onSortChange).toHaveBeenCalledWith({ columnId: 'name', direction: 'desc' });
  });
  it('shows the empty, loading and error slots', () => {
    const { rerender } = renderUi(<DataTable caption="T" columns={columns} rows={[]} getRowId={(r: Row) => r.id} empty={<EmptyState title="Nothing yet" />} loading={false} />);
    expect(screen.getByText('Nothing yet')).toBeTruthy();
    rerender(<DataTable caption="T" columns={columns} rows={[]} getRowId={(r: Row) => r.id} empty="x" loading={false} error={<ErrorState title="Broke" body="b" onRetry={() => {}} />} />);
    expect(screen.getByRole('alert').textContent).toContain('Broke');
  });
});

describe('DataTable panel mode', () => {
  const table = (data: Row[], defaultExpandedId?: string) => (
    <DataTable caption="T" columns={columns} rows={data} getRowId={(r) => r.id} empty="none" loading={false}
      expandable={{ mode: 'panel', label: (r) => 'Expand ' + r.name, panelLabel: (r) => 'Detail ' + r.name, defaultExpandedId, renderDetail: (r) => 'detail for ' + r.name }} />
  );
  it('keeps the panel open when the rows are refetched', async () => {
    const { rerender } = renderUi(table(rows));
    await userEvent.click(screen.getByRole('button', { name: 'Expand Ada' }));
    expect(screen.getByRole('complementary', { name: 'Detail Ada' })).toBeTruthy();
    rerender(<CSPProvider disableStyleElements><MemoryRouter>{table(rows.map((r) => ({ ...r })))}</MemoryRouter></CSPProvider>);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.getByRole('complementary', { name: 'Detail Ada' })).toBeTruthy();
  });
  it('shows one panel at a time and starts open on defaultExpandedId', async () => {
    renderUi(table(rows, 'r2'));
    expect(screen.getByRole('complementary', { name: 'Detail Bob' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Expand Ada' }));
    expect(screen.queryByRole('complementary', { name: 'Detail Bob' })).toBeNull();
    expect(screen.getByRole('complementary', { name: 'Detail Ada' })).toBeTruthy();
  });
  it('Escape closes the panel and returns focus to the row toggle', async () => {
    renderUi(table(rows));
    const toggle = screen.getByRole('button', { name: 'Expand Ada' });
    await userEvent.click(toggle);
    const panel = screen.getByRole('complementary', { name: 'Detail Ada' });
    panel.tabIndex = -1;
    panel.focus();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('complementary')).toBeNull();
    await vi.waitFor(() => expect(document.activeElement).toBe(toggle));
  });
});

describe('small pieces', () => {
  it('Avatar shows initials and a name', () => {
    renderUi(<Avatar name="Ada Lovelace" />);
    expect(screen.getByRole('img', { name: 'Ada Lovelace' }).textContent).toBe('AL');
  });
  it('Kbd renders each key', () => {
    renderUi(<Kbd keys={['Mod', 'K']} />);
    expect(screen.getByText('K')).toBeTruthy();
  });
  it('Skeleton is hidden from assistive tech', () => {
    const { container } = renderUi(<Skeleton />);
    expect(container.querySelector('[aria-hidden="true"]')).toBeTruthy();
  });
  it('VisuallyHidden keeps its text in the DOM', () => {
    renderUi(<VisuallyHidden>for readers</VisuallyHidden>);
    expect(screen.getByText('for readers')).toBeTruthy();
  });
  it('ErrorState retries', async () => {
    const onRetry = vi.fn();
    renderUi(<ErrorState title="Could not load" body="Try later" onRetry={onRetry} />);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });
});
