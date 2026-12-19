import { describe, expect, it } from 'vitest';
import { visibleNav } from './navItems';

const labels = (session: { isDesk: boolean; isScoped: boolean }) => visibleNav(session).map((n) => n.label);

describe('visibleNav', () => {
  it('shows every link to the desk', () => {
    expect(labels({ isDesk: true, isScoped: false })).toEqual(['Tickets', 'Clients', 'Invoices', 'Reports', 'Settings']);
  });
  it('hides the desk links from a client', () => {
    expect(labels({ isDesk: false, isScoped: false })).toEqual(['Tickets', 'Invoices', 'Settings']);
  });
  it('shows only Tickets to a scoped magic-link session', () => {
    expect(labels({ isDesk: false, isScoped: true })).toEqual(['Tickets']);
  });
});
