import { useState, type ReactNode } from 'react';
import { Archive, Plus, Send, Trash2 } from 'lucide-react';
import {
  Avatar,
  Button,
  Checkbox,
  Combobox,
  ConfirmDialog,
  DataTable,
  DateField,
  DateText,
  Dialog,
  Drawer,
  EmptyState,
  ErrorState,
  FileAttach,
  FilterBar,
  IconButton,
  Kbd,
  LinkButton,
  Menu,
  Money,
  MoneyByCurrency,
  PersonName,
  Popover,
  Segmented,
  Select,
  ShortId,
  Skeleton,
  StatusBadge,
  Switch,
  TabPanel,
  Tabs,
  TextArea,
  TextField,
  Tooltip,
  toast,
} from '../ui';
import { useTheme } from '../../theme/ThemeContext';
import styles from './UiDemo.module.css';

interface InvoiceRow {
  id: string;
  client: string;
  status: 'draft' | 'sent' | 'paid' | 'void';
  total: number;
  currency: string;
  due: string;
}

const invoices: InvoiceRow[] = [
  { id: 'a1b2c3d4-0001', client: 'Seed Client Ltd', status: 'paid', total: 13920, currency: 'KES', due: '2026-12-01' },
  { id: 'e5f6a7b8-0002', client: 'Brand Bistro', status: 'sent', total: 48500, currency: 'KES', due: '2026-12-24' },
  { id: 'c9d0e1f2-0003', client: 'Village', status: 'draft', total: 1200, currency: 'USD', due: '2027-01-10' },
];

const clients = [
  { id: '1', name: 'Seed Client Ltd', email: 'seed-client@example.test' },
  { id: '2', name: 'Brand Bistro', email: 'riri@example.test' },
  { id: '3', name: 'Village', email: 'hello@example.test' },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.section}>
      <h2 className={styles.heading}>{title}</h2>
      <div className={styles.row}>{children}</div>
    </section>
  );
}

export default function UiDemo() {
  const { theme, toggle } = useTheme();
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('new');
  const [tab, setTab] = useState('reply');
  const [select, setSelect] = useState('open');
  const [client, setClient] = useState<(typeof clients)[number] | null>(null);
  const [date, setDate] = useState('2026-12-24');
  const [checked, setChecked] = useState(true);
  const [on, setOn] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [dialog, setDialog] = useState(false);
  const [dirtyDialog, setDirtyDialog] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [drawer, setDrawer] = useState(false);

  return (
    <main className={styles.page} data-testid="ui-demo">
      <header className={styles.header}>
        <h1 className={styles.title}>Lodgr ui components</h1>
        <Button variant="secondary" onClick={(e) => toggle({ x: e.clientX, y: e.clientY })}>
          Theme: {theme}
        </Button>
      </header>

      <Section title="Button, IconButton, LinkButton">
        <Button variant="primary" icon={Plus}>New ticket</Button>
        <Button variant="secondary" iconEnd={Send}>Send</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="danger" icon={Trash2}>Delete</Button>
        <Button variant="primary" pending>Saving</Button>
        <Button variant="secondary" disabled>Disabled</Button>
        <Button variant="primary" size="sm">Small</Button>
        <Button variant="primary" size="lg">Large</Button>
        <IconButton icon={Archive} label="Archive ticket" variant="secondary" />
        <LinkButton to="/tickets" variant="secondary">Open tickets</LinkButton>
      </Section>

      <Section title="TextField, TextArea, DateField, Select, Combobox">
        <TextField label="Subject" hint="Shown in the ticket list" />
        <TextField label="Email" type="email" error="Enter a valid address" defaultValue="not-an-email" />
        <TextField label="Search" type="search" shortcut="Mod+K" placeholder="Search tickets" />
        <TextArea label="Reply" minRows={3} maxRows={6} onModEnter={() => toast.show({ title: 'Sent', tone: 'success' })} />
        <DateField label="Due date" value={date} onChange={setDate} />
        <Select
          label="Status"
          options={[{ value: 'open', label: 'Open' }, { value: 'closed', label: 'Closed' }]}
          value={select}
          onValueChange={setSelect}
        />
        <Combobox
          label="Client"
          items={clients}
          itemKey={(c) => c.id}
          itemLabel={(c) => c.name}
          itemDetail={(c) => c.email}
          value={client}
          onValueChange={setClient}
          placeholder="Find a client"
          emptyText="No clients match"
        />
      </Section>

      <Section title="Checkbox, Switch, FilterBar, Segmented, Tabs">
        <Checkbox label="Send a copy to me" checked={checked} onCheckedChange={setChecked} />
        <Checkbox label="Some selected" checked={false} indeterminate onCheckedChange={() => {}} />
        <Switch label="Auto-acknowledge" checked={on} onCheckedChange={setOn} />
        <FilterBar
          label="Status filter"
          options={[{ value: 'all', label: 'All', count: 14 }, { value: 'open', label: 'Open', count: 5 }, { value: 'closed', label: 'Closed', count: 9 }]}
          value={filter}
          onValueChange={setFilter}
        />
        <Segmented label="Sort" options={[{ value: 'new', label: 'Newest' }, { value: 'old', label: 'Oldest' }]} value={sort} onValueChange={setSort} />
        <Tabs label="Composer" items={[{ value: 'reply', label: 'Reply' }, { value: 'note', label: 'Internal note' }]} value={tab} onValueChange={setTab}>
          <TabPanel value="reply">Reply to the client.</TabPanel>
          <TabPanel value="note">Only the desk sees this.</TabPanel>
        </Tabs>
      </Section>

      <Section title="Overlays">
        <Button onClick={() => setDialog(true)}>Dialog</Button>
        <Button onClick={() => setDirtyDialog(true)}>Dirty dialog</Button>
        <Button onClick={() => setConfirm(true)}>Confirm</Button>
        <Button onClick={() => setDrawer(true)}>Drawer</Button>
        <Menu label="Row actions" items={[{ label: 'Archive', icon: Archive, onSelect: () => toast.show({ title: 'Archived' }) }, 'separator', { label: 'Delete', icon: Trash2, tone: 'danger', onSelect: () => {} }]} />
        <Popover label="Filters" trigger="Popover">Filter options go here.</Popover>
        <Tooltip content="Search" shortcut={['Mod', 'K']}>
          <Button variant="ghost">Tooltip</Button>
        </Tooltip>
        <Button onClick={() => toast.show({ title: 'Ticket resolved', action: { label: 'Undo', onClick: () => {} } })}>Toast</Button>
        <Button onClick={() => toast.show({ title: 'That action failed. Try again.', tone: 'error' })}>Error toast</Button>
        <Dialog title="Edit invoice" description="Change the due date or the items." open={dialog} onOpenChange={setDialog} footer={<Button onClick={() => setDialog(false)} variant="primary">Done</Button>}>
          <TextField label="Reference" />
        </Dialog>
        <Dialog title="Edit draft" dirty open={dirtyDialog} onOpenChange={setDirtyDialog} size="sm">
          <TextField label="Note" defaultValue="Unsaved words" />
        </Dialog>
        <ConfirmDialog title="Delete client" body="This removes the client and every ticket." confirmLabel="Delete" tone="danger" typedConfirmation="DELETE" open={confirm} onOpenChange={setConfirm} onConfirm={() => {}} />
        <Drawer title="Controls" side="right" open={drawer} onOpenChange={setDrawer}>Sort and filter controls.</Drawer>
      </Section>

      <Section title="DataTable and values">
        <DataTable
          caption="Invoices"
          rows={invoices}
          getRowId={(r) => r.id}
          loading={false}
          empty={<EmptyState title="No invoices yet" />}
          expandable={{ mode: 'inline', label: (r) => `Show ${r.client} invoice`, renderDetail: (r) => <Money amount={r.total} currency={r.currency} size="lg" /> }}
          columns={[
            { id: 'id', header: 'Invoice', align: 'start', width: '9rem', cell: (r) => <ShortId id={r.id} /> },
            { id: 'client', header: 'Client', align: 'start', width: '14rem', cell: (r) => <PersonName name={r.client} /> },
            { id: 'status', header: 'Status', align: 'start', width: '9rem', cell: (r) => <StatusBadge kind="invoice" status={r.status} /> },
            { id: 'due', header: 'Due', align: 'start', width: '9rem', cell: (r) => <DateText value={r.due} mode="date" /> },
            { id: 'total', header: 'Total', align: 'end', width: '9rem', cell: (r) => <Money amount={r.total} currency={r.currency} size="md" /> },
          ]}
        />
      </Section>

      <Section title="Values, Avatar, Kbd, FileAttach">
        <Money amount={13920} currency="KES" size="display" />
        <Money amount={13920} currency="KES" size="md" tone="struck" />
        <MoneyByCurrency totals={{ KES: 62420, USD: 1200 }} size="lg" />
        <StatusBadge kind="ticket" status="open" />
        <StatusBadge kind="ticket" status="acknowledged" />
        <StatusBadge kind="ticket" status="pending" />
        <StatusBadge kind="ticket" status="closed" />
        <PersonName name="Chigy" role="desk" />
        <PersonName name="Unknown sender" role="unknown" />
        <DateText value="2026-12-18T09:30:00Z" mode="datetime" />
        <Avatar name="Ada Lovelace" size="sm" />
        <Avatar name="Ada Lovelace" />
        <Avatar name="Ada Lovelace" size="lg" />
        <Kbd keys={['Mod', 'Enter']} />
        <FileAttach file={file} onFileChange={setFile} />
      </Section>

      <Section title="Skeleton, EmptyState, ErrorState">
        <Skeleton width="space-12" height="space-5" />
        <Skeleton shape="circle" width="space-8" height="space-8" />
        <Skeleton shape="block" width="space-12" height="space-9" />
        <EmptyState title="Nothing here yet" body="New tickets will appear in this list." action={<Button variant="primary">New ticket</Button>} />
        <ErrorState title="Could not load tickets" body="The server did not answer." onRetry={() => {}} />
      </Section>
    </main>
  );
}
