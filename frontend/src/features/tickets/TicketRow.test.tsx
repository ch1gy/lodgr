import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import type { TicketResponse } from '../../api/types';
import { renderUi } from '../../shared/ui/testing';
import { TicketRow } from './TicketRow';

function ticket(status: TicketResponse['status']): TicketResponse {
  return {
    id: '0123456789abcdef',
    title: 'Printer offline',
    description: '',
    status,
    created_by: 'c',
    client_id: 'c',
    created_at: '2030-01-01T10:00:00Z',
    priority: 'medium',
    category: null,
    due_date: '2030-02-01',
    estimated_completion: null,
    ticket_type: 'standard',
    recurring: true,
    recurring_interval_days: 7,
    sub_client_id: null,
    sub_client_name: null,
  };
}

const noop = vi.fn();

function row(status: TicketResponse['status']) {
  return renderUi(
    <ul>
      <TicketRow
        rowRef={noop}
        ticket={ticket(status)}
        index={0}
        clientName="Bahari"
        isDesk={false}
        selecting={false}
        checked={false}
        isNew={false}
        morph={false}
        onToggle={noop}
        onOpen={noop}
        onAcknowledge={noop}
        onResolve={noop}
      />
    </ul>,
  );
}

describe('TicketRow', () => {
  it('shows a live timer on an open ticket', () => {
    row('open');
    expect(screen.getByRole('timer')).toBeTruthy();
  });

  it('shows no timer on a closed ticket', () => {
    row('closed');
    expect(screen.queryByRole('timer')).toBeNull();
  });

  it('puts the recurring flag on the category line, not beside the title', () => {
    row('open');
    const flag = screen.getByText('Recurring');
    expect(flag.parentElement?.textContent).toContain('Standard');
  });
});
