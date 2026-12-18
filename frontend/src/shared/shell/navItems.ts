import { FileChartColumn, Inbox, Receipt, Settings, Users, type LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  deskOnly?: boolean;
  hiddenForScoped?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { to: '/tickets', label: 'Tickets', icon: Inbox },
  { to: '/clients', label: 'Clients', icon: Users, deskOnly: true },
  { to: '/invoices', label: 'Invoices', icon: Receipt, hiddenForScoped: true },
  { to: '/reports', label: 'Reports', icon: FileChartColumn, deskOnly: true },
  { to: '/settings', label: 'Settings', icon: Settings, hiddenForScoped: true },
];

export function visibleNav(access: { isDesk: boolean; isScoped: boolean }): NavItem[] {
  return NAV_ITEMS.filter((item) => (!item.deskOnly || access.isDesk) && !(item.hiddenForScoped && access.isScoped));
}

export const TAB_KEYS = ['/tickets', '/invoices', '/clients'];

export function splitForTabs(items: NavItem[]): { tabs: NavItem[]; more: NavItem[] } {
  const tabs = TAB_KEYS.map((key) => items.find((item) => item.to === key)).filter((item): item is NavItem => item !== undefined);
  const more = items.filter((item) => !TAB_KEYS.includes(item.to));
  return { tabs, more };
}
