import { useState, type ReactElement } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { Autocomplete } from '@base-ui/react/autocomplete';
import { AppProviders } from './providers/AppProviders';
import {
  Avatar,
  Checkbox,
  Combobox,
  CommandDialog,
  ConfirmDialog,
  DataTable,
  DateField,
  Dialog,
  Drawer,
  FilterBar,
  Menu,
  Popover,
  Segmented,
  Select,
  Switch,
  TabPanel,
  Tabs,
  TextField,
  Tooltip,
  Button,
  toast,
} from './ui';
import { Select as BareSelect } from '@base-ui/react/select';

const MOUNTED_PARTS = new Set([
  'alert-dialog',
  'autocomplete',
  'avatar',
  'button',
  'checkbox',
  'combobox',
  'csp-provider',
  'dialog',
  'drawer',
  'field',
  'menu',
  'popover',
  'select',
  'switch',
  'tabs',
  'toast',
  'toggle',
  'toggle-group',
  'tooltip',
]);

const sources = import.meta.glob('/src/**/*.{ts,tsx}', { query: '?raw', eager: true, import: 'default' }) as Record<string, string>;

function stubDesktopMedia(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    (query: string) => ({
      matches: matches && !query.includes('max-width'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
      onchange: null,
    }),
  );
}

function renderInApp(ui: ReactElement) {
  return render(
    <MemoryRouter>
      <AppProviders queryClient={new QueryClient()}>{ui}</AppProviders>
    </MemoryRouter>,
  );
}

const styleCount = () => document.querySelectorAll('style').length;

const rows = [{ id: 'a', name: 'Ada' }];

function Controlled({ children }: { children: (v: string, set: (n: string) => void) => ReactElement }) {
  const [v, set] = useState('one');
  return children(v, set);
}

const options = [
  { value: 'one', label: 'One' },
  { value: 'two', label: 'Two' },
];

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 401 })));
  stubDesktopMedia(true);
  document.documentElement.removeAttribute('data-theme');
});

describe('CSP: no <style> elements under the app providers', () => {
  const cases: Array<[string, () => ReactElement, (user: ReturnType<typeof userEvent.setup>) => Promise<void>, RegExp]> = [
    ['Dialog', () => <Dialog title="Edit" open onOpenChange={() => {}}>body</Dialog>, async () => {}, /Edit/],
    [
      'AlertDialog (ConfirmDialog)',
      () => <ConfirmDialog title="Sure" body="b" confirmLabel="Yes" open onOpenChange={() => {}} onConfirm={() => {}} />,
      async () => {},
      /Sure/,
    ],
    ['Drawer', () => <Drawer title="Side" open onOpenChange={() => {}}>x</Drawer>, async () => {}, /Side/],
    [
      'Menu',
      () => <Menu label="Row actions" items={[{ label: 'Archive', onSelect: () => {} }, 'separator', { label: 'Delete', onSelect: () => {}, tone: 'danger' }]} />,
      async (u) => u.click(screen.getByRole('button', { name: 'Row actions' })),
      /Archive/,
    ],
    [
      'Select',
      () => <Controlled>{(v, set) => <Select label="Pick" options={options} value={v} onValueChange={set} />}</Controlled>,
      async (u) => u.click(screen.getByRole('combobox', { name: /Pick/ })),
      /Two/,
    ],
    [
      'Combobox',
      () => (
        <Combobox
          label="Client"
          items={['Ada', 'Bob']}
          itemKey={(i) => i}
          itemLabel={(i) => i}
          value={null}
          onValueChange={() => {}}
          placeholder="Search"
          emptyText="None"
        />
      ),
      async (u) => u.click(screen.getByRole('button', { name: 'Client' })),
      /Bob/,
    ],
    [
      'Autocomplete',
      () => (
        <Autocomplete.Root items={['Tickets', 'Invoices']} defaultOpen>
          <Autocomplete.Input aria-label="Palette" />
          <Autocomplete.Portal>
            <Autocomplete.Positioner>
              <Autocomplete.Popup>
                <Autocomplete.List>
                  {(item: string) => (
                    <Autocomplete.Item key={item} value={item}>
                      {item}
                    </Autocomplete.Item>
                  )}
                </Autocomplete.List>
              </Autocomplete.Popup>
            </Autocomplete.Positioner>
          </Autocomplete.Portal>
        </Autocomplete.Root>
      ),
      async () => {},
      /Invoices/,
    ],
    [
      'CommandDialog',
      () => (
        <CommandDialog
          title="Command palette"
          open
          onOpenChange={() => {}}
          query=""
          onQueryChange={() => {}}
          placeholder="Search"
          groups={[{ value: 'Actions', items: [{ id: 'a', label: 'Switch theme', onSelect: () => {} }] }]}
          emptyText={() => 'none'}
        />
      ),
      async () => {},
      /Switch theme/,
    ],
    [
      'Popover',
      () => <Popover label="Filters" trigger="Open filters">popover body</Popover>,
      async (u) => u.click(screen.getByRole('button', { name: 'Open filters' })),
      /popover body/,
    ],
    [
      'Tooltip',
      () => <Tooltip content="Helpful tip"><Button>Hover me</Button></Tooltip>,
      async (u) => {
        await u.tab();
      },
      /Helpful tip/,
    ],
    [
      'Toast',
      () => <Button onClick={() => toast.show({ title: 'Saved', tone: 'success', action: { label: 'Undo', onClick: () => {} } })}>Fire</Button>,
      async (u) => u.click(screen.getByRole('button', { name: 'Fire' })),
      /Saved/,
    ],
    [
      'DateField picker',
      () => <DateField label="Due" value="2026-12-01" onChange={() => {}} />,
      async (u) => u.click(screen.getByRole('button', { name: /Open calendar for Due/ })),
      /December 2026/,
    ],
    [
      'Tabs, ToggleGroup, Checkbox, Switch, Field, Avatar, DataTable',
      () => (
        <div>
          <Tabs label="Composer" items={[{ value: 'a', label: 'Reply' }, { value: 'b', label: 'Note' }]} value="a" onValueChange={() => {}}>
            <TabPanel value="a">A</TabPanel>
            <TabPanel value="b">B</TabPanel>
          </Tabs>
          <FilterBar label="Status" options={[{ value: 'x', label: 'All', count: 3 }]} value="x" onValueChange={() => {}} />
          <Segmented label="Sort" options={[{ value: 'x', label: 'New' }]} value="x" onValueChange={() => {}} />
          <Checkbox label="Check" checked onCheckedChange={() => {}} />
          <Switch label="Toggle" checked={false} onCheckedChange={() => {}} />
          <TextField label="Name" />
          <Avatar name="Ada Lovelace" />
          <DataTable
            caption="People"
            columns={[{ id: 'n', header: 'Name', cell: (r: { id: string; name: string }) => r.name, align: 'start', width: '10rem' }]}
            rows={rows}
            getRowId={(r) => r.id}
            expandable={{ renderDetail: (r) => r.name, label: (r) => `Expand ${r.name}`, mode: 'inline' }}
            empty="none"
            loading={false}
          />
        </div>
      ),
      async () => {},
      /Reply/,
    ],
  ];

  it.each(cases)('%s', async (_name, build, open, expected) => {
    const user = userEvent.setup();
    renderInApp(build());
    await act(async () => {
      await open(user);
    });
    await waitFor(() => expect(screen.getAllByText(expected).length).toBeGreaterThan(0));
    expect(styleCount()).toBe(0);
  });

  it('control: the same Select without CSPProvider injects a <style>', async () => {
    const user = userEvent.setup();
    render(
      <BareSelect.Root items={options} defaultValue="one">
        <BareSelect.Trigger aria-label="Bare">
          <BareSelect.Value />
        </BareSelect.Trigger>
        <BareSelect.Portal>
          <BareSelect.Positioner>
            <BareSelect.Popup>
              <BareSelect.List>
                <BareSelect.Item value="one">
                  <BareSelect.ItemText>One</BareSelect.ItemText>
                </BareSelect.Item>
              </BareSelect.List>
            </BareSelect.Popup>
          </BareSelect.Positioner>
        </BareSelect.Portal>
      </BareSelect.Root>,
    );
    await user.click(screen.getByRole('combobox', { name: 'Bare' }));
    await waitFor(() => expect(styleCount()).toBeGreaterThan(0));
  });
});

describe('CSP: every Base UI part imported in src is mounted above', () => {
  it('has no unlisted part', () => {
    const imported = new Set<string>();
    for (const text of Object.values(sources)) {
      for (const m of text.matchAll(/from '@base-ui\/react\/([a-z-]+)'/g)) imported.add(m[1]);
    }
    const missing = [...imported].filter((p) => !MOUNTED_PARTS.has(p));
    expect(missing).toEqual([]);
    expect(imported.size).toBeGreaterThan(10);
  });
});
