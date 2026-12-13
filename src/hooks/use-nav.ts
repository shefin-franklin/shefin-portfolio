'use client';

import { useMemo } from 'react';
import type { NavItem, NavGroup } from '@/types';

export function useFilteredNavItems(items: NavItem[]) {
  return items;
}

export function useFilteredNavGroups(groups: NavGroup[], portfolio: boolean) {
  return useMemo(
    () =>
      portfolio
        ? groups
        : groups.map((group) => ({
            ...group,
            items: group.items.filter((item) => item.url !== '/admin')
          })),
    [groups, portfolio]
  );
}
