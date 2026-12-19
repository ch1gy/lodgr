import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Link, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { TicketWithThread } from '../../api/types';

const postMessage = vi.fn();

function listed(id: string, title: string): Omit<TicketWithThread, 'thread'> {
  const { thread, ...rest } = ticket(id, title);
  void thread;
  return rest;
}

function ticket(id: string, title: string): TicketWithThread {
  return {
    id,
    title,
    description: 'Body',
    status: 'open',
    created_by: 'c',
    client_id: 'client-1',
    created_at: '2026-12-19T08:00:00Z',
    priority: 'medium',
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

vi.mock('../../api/tickets', () => ({
  tickets: {
    get: vi.fn(async (id: string) => ticket(id, id === 'ticket-a' ? 'First ticket' : 'Second ticket')),
    list: vi.fn(async () => ({ tickets: [listed('ticket-a', 'First ticket'), listed('ticket-b', 'Second ticket')], total: 2, page: 1, limit: 50 })),
    listNotes: vi.fn(async () => []),
    postMessage: (...args: unknown[]) => postMessage(...args),
    addNote: vi.fn(),
  },
}));
vi.mock('../../api/admin', () => ({ admin: { listClients: vi.fn(async () => []) } }));
vi.mock('../../auth/AuthContext', () => ({
  useAuth: () => ({ isDesk: true, isScoped: false, profile: { name: 'Desk' } }),
}));
vi.mock('../../shared/legacy/modals', () => ({ MagicLinkModal: () => null }));

import { TicketDetailRoute } from './TicketDetailRoute';

const replyBox = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Reply text' });
const sendButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Send reply' });

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(['tickets', 1, 50], {
    tickets: [listed('ticket-a', 'First ticket'), listed('ticket-b', 'Second ticket')],
    total: 2,
    page: 1,
    limit: 50,
  });
  return render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/tickets/ticket-a']}>
          <Link to="/tickets/ticket-b">go to b</Link>
          <Routes>
            <Route path="/tickets/:id" element={<TicketDetailRoute />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
  );
}

describe('ticket composer', () => {
  beforeEach(() => {
    postMessage.mockReset();
  });

  it('starts empty on another ticket, with sending disabled', async () => {
    setup();
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'First ticket' });
    await user.type(replyBox(), 'half written');
    expect(sendButton().disabled).toBe(false);

    await user.click(screen.getByRole('link', { name: 'go to b' }));
    await screen.findByRole('heading', { name: 'Second ticket' });
    expect(replyBox().value).toBe('');
    expect(sendButton().disabled).toBe(true);
  });

  it('sends once when Ctrl+Enter is pressed twice quickly', async () => {
    let release: () => void = () => {};
    postMessage.mockImplementation(() => new Promise<{ id: string }>((resolve) => (release = () => resolve({ id: 'm1' }))));
    setup();
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'First ticket' });
    const box = replyBox();
    await user.type(box, 'hello there');
    await user.keyboard('{Control>}{Enter}{Enter}{/Control}');
    await waitFor(() => expect(postMessage).toHaveBeenCalledTimes(1));
    release();
    await waitFor(() => expect(box.value).toBe(''));
    expect(postMessage).toHaveBeenCalledTimes(1);
    expect(postMessage).toHaveBeenCalledWith('ticket-a', 'hello there', undefined);
  });

  it('enables sending for a file alone and sends an empty body with it', async () => {
    postMessage.mockResolvedValue({ id: 'm2' });
    setup();
    const user = userEvent.setup();
    await screen.findByRole('heading', { name: 'First ticket' });
    expect(sendButton().disabled).toBe(true);
    const file = new File(['x'], 'notes.txt', { type: 'text/plain' });
    await user.upload(screen.getByTestId('file-attach-input'), file);
    expect(sendButton().disabled).toBe(false);
    await user.click(screen.getByRole('button', { name: 'Send reply' }));
    await waitFor(() => expect(postMessage).toHaveBeenCalledWith('ticket-a', '', file));
  });
});
