import { describe, expect, it } from 'vitest';
import { splitForTabs, visibleNav } from './navItems';

const names = (items: { label: string }[]) => items.map((i) => i.label);

describe('visibleNav', () => {
  it('gives the desk every destination', () => {
    expect(names(visibleNav({ isDesk: true, isScoped: false }))).toEqual(['Tickets', 'Clients', 'Invoices', 'Reports', 'Settings']);
  });
  it('hides the desk-only links from a client', () => {
    expect(names(visibleNav({ isDesk: false, isScoped: false }))).toEqual(['Tickets', 'Invoices', 'Settings']);
  });
  it('leaves a scoped session with tickets only', () => {
    expect(names(visibleNav({ isDesk: false, isScoped: true }))).toEqual(['Tickets']);
  });
});

describe('splitForTabs', () => {
  it('puts tickets, invoices and clients in the bar and the rest under More', () => {
    const { tabs, more } = splitForTabs(visibleNav({ isDesk: true, isScoped: false }));
    expect(names(tabs)).toEqual(['Tickets', 'Invoices', 'Clients']);
    expect(names(more)).toEqual(['Reports', 'Settings']);
  });
});
