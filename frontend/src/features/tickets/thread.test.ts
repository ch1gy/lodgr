import { describe, expect, it } from 'vitest';
import type { InternalNote, ThreadEntry } from '../../api/types';
import { buildThread } from './thread';
import { neighbours } from './listContext';

const message = (id: string, at: string): ThreadEntry => ({
  id,
  ticket_id: 't',
  sender_id: 's',
  sender_role: 'client',
  sender_name: 'Client',
  body: id,
  attachment_path: null,
  created_at: at,
});
const note = (id: string, at: string): InternalNote => ({ id, ticket_id: 't', author_id: 'd', body: id, created_at: at });

describe('thread', () => {
  const messages = [message('m1', '2026-12-19T08:00:00Z'), message('m2', '2026-12-19T10:00:00Z')];
  const notes = [note('n1', '2026-12-19T09:00:00Z')];

  it('places a note between the messages it falls between for the desk', () => {
    expect(buildThread(messages, notes, true).map((i) => i.id)).toEqual(['m1', 'n1', 'm2']);
  });

  it('leaves notes out for anyone who is not the desk', () => {
    expect(buildThread(messages, notes, false).map((i) => i.id)).toEqual(['m1', 'm2']);
  });
});

describe('neighbours', () => {
  it('finds the ticket before and after the current one', () => {
    expect(neighbours(['a', 'b', 'c'], 'b')).toEqual({ previous: 'a', next: 'c' });
    expect(neighbours(['a', 'b', 'c'], 'a')).toEqual({ previous: null, next: 'b' });
    expect(neighbours(['a', 'b', 'c'], 'z')).toEqual({ previous: null, next: null });
  });
});
