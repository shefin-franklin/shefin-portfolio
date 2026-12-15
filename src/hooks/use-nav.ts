'use client';

import { useMemo } from 'react';
import type { NavItem, NavGroup } from '@/types';

export function useFilteredNavItems(items: NavItem[]) {
  return items;
}

export function useFilteredNavGroups(groups: NavGroup[], portfolio = true) {
  return useMemo(
    () =>
      portfolio
        ? groups
        : groups.map((group) => ({
            ...group,
            items: group.items.filter(
              (item) =>
                ![
                  '/admin',
                  '/admin/projects',
                  '/admin/blog',
                  '/admin/tools',
                  '/admin/reviews'
                ].includes(item.url)
            )
          })),
    [groups, portfolio]
  );
}
