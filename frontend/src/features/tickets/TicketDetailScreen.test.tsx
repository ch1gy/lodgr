import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CSPProvider } from '@base-ui/react/csp-provider';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TicketWithThread } from '../../api/types';
import { TicketDetailRoute } from './TicketDetailRoute';

const postMessage = vi.fn();
const getTicket = vi.fn();

vi.mock('../../api/tickets', () => ({
  tickets: {
    get: (id: string) => getTicket(id),
    list: () => Promise.resolve({ tickets: [], total: 0, page: 1, limit: 50 }),
    listNotes: () => Promise.resolve([]),
    postMessage: (...args: unknown[]) => postMessage(...args),
  },
}));
vi.mock('../../api/admin', () => ({ admin: { listClients: () => Promise.resolve([]) } }));
vi.mock('../../auth/AuthContext', () => ({
  useAuth: () => ({ isDesk: true, isScoped: false, profile: { name: 'Desk' } }),
}));
vi.mock('../../shared/shell/AppShell', () => ({ AppShell: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
vi.mock('../../shared/legacyModals', () => ({ MagicLinkModal: () => null }));

function makeTicket(id: string, title: string): TicketWithThread {
  return {
    id,
    title,
    description: 'Something is wrong',
    status: 'open',
    created_by: 'c1',
    client_id: 'c1',
    created_at: '2030-01-01T10:00:00Z',
    priority: 'high',
    category: null,
    due_date: null,
    estimated_completion: null,
    ticket_type: 'standard',
    recurring: false,
    recurring_interval_days: null,
    sub_client_id: null,
    sub_client_name: null,
    thread: [],
  };
}

function Jump() {
  const navigate = useNavigate();
  return <button onClick={() => navigate('/tickets/bbbbbbbb-0000')}>Go to B</button>;
}

function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(['ticket', 'bbbbbbbb-0000'], makeTicket('bbbbbbbb-0000', 'Ticket B'));
  return render(
    <CSPProvider disableStyleElements>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/tickets/aaaaaaaa-0000']}>
          <Jump />
          <Routes>
            <Route path="/tickets/:id" element={<TicketDetailRoute />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </CSPProvider>,
  );
}

describe('TicketDetailScreen', () => {
  beforeEach(() => {
    postMessage.mockReset();
    getTicket.mockReset();
    getTicket.mockImplementation((id: string) =>
      Promise.resolve(makeTicket(id, id.startsWith('a') ? 'Ticket A' : 'Ticket B')),
    );
  });

  it('starts every ticket with an empty composer', async () => {
    const user = userEvent.setup();
    mount();
    const box = await screen.findByPlaceholderText('Write a reply…');
    await user.type(box, 'half a reply');
    expect((box as HTMLTextAreaElement).value).toBe('half a reply');

    await user.click(screen.getByRole('button', { name: 'Go to B' }));
    await screen.findByRole('heading', { name: 'Ticket B' });
    expect((screen.getByPlaceholderText('Write a reply…') as HTMLTextAreaElement).value).toBe('');
    expect((screen.getByRole('button', { name: 'Send reply' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('sends once when Ctrl+Enter is pressed twice', async () => {
    let release: () => void = () => {};
    postMessage.mockImplementation(() => new Promise<{ id: string }>((resolve) => (release = () => resolve({ id: 'm1' }))));
    const user = userEvent.setup();
    mount();
    const box = await screen.findByPlaceholderText('Write a reply…');
    await user.type(box, 'on my way');
    await user.keyboard('{Control>}{Enter}{Enter}{/Control}');
    await act(async () => release());
    await waitFor(() => expect((box as HTMLTextAreaElement).value).toBe(''));
    expect(postMessage).toHaveBeenCalledTimes(1);
  });

  it('keeps the draft when sending fails', async () => {
    postMessage.mockRejectedValue(new Error('nope'));
    const user = userEvent.setup();
    mount();
    const box = await screen.findByPlaceholderText('Write a reply…');
    await user.type(box, 'keep me');
    await user.click(screen.getByRole('button', { name: 'Send reply' }));
    await waitFor(() => expect(postMessage).toHaveBeenCalledTimes(1));
    expect((box as HTMLTextAreaElement).value).toBe('keep me');
  });
});
