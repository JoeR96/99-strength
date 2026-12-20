import { Dumbbell, House, TrendingUp, CircleUser } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface TabDefinition {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Route prefixes that light this tab up. */
  matches: string[];
  /** Route prefixes under `matches` that belong to another tab (the Hevy inbox is Today's, not You's). */
  excludes?: string[];
  /** A live count shown on the tab; `pendingSync` is the offline queue length. */
  badge?: 'pendingSync';
}

/** Four tabs: what to do now, the plan, how it's going, and everything about you. */
export const TABS: TabDefinition[] = [
  {
    to: '/today',
    label: 'Today',
    icon: House,
    matches: ['/today', '/current', '/dashboard', '/hevy/inbox', '/gym'],
    badge: 'pendingSync',
  },
  {
    to: '/train',
    label: 'Train',
    icon: Dumbbell,
    matches: ['/train', '/workout', '/setup', '/programs', '/plans', '/routines'],
  },
  { to: '/progress', label: 'Progress', icon: TrendingUp, matches: ['/progress', '/history', '/cardio'] },
  {
    to: '/settings',
    label: 'You',
    icon: CircleUser,
    matches: ['/settings', '/progression', '/hevy', '/simulate', '/habits'],
    excludes: ['/hevy/inbox'],
  },
];

function underPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isTabActive(tab: TabDefinition, pathname: string): boolean {
  if (tab.excludes?.some((m) => underPrefix(pathname, m))) return false;
  return tab.matches.some((m) => underPrefix(pathname, m));
}
