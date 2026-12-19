export interface NavItem {
  to: string;
  label: string;
  deskOnly: boolean;
  unscopedOnly: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/tickets', label: 'Tickets', deskOnly: false, unscopedOnly: false },
  { to: '/clients', label: 'Clients', deskOnly: true, unscopedOnly: false },
  { to: '/invoices', label: 'Invoices', deskOnly: false, unscopedOnly: true },
  { to: '/reports', label: 'Reports', deskOnly: true, unscopedOnly: false },
  { to: '/settings', label: 'Settings', deskOnly: false, unscopedOnly: true },
];

export function visibleNav(session: { isDesk: boolean; isScoped: boolean }): NavItem[] {
  return NAV_ITEMS.filter((item) => (!item.deskOnly || session.isDesk) && !(item.unscopedOnly && session.isScoped));
}
