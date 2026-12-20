'use client';

import { selectedSetting, settingsUrl } from '@/config/site-settings';
import { usePathname, useSearchParams } from 'next/navigation';
import { useMemo } from 'react';

type BreadcrumbItem = {
  title: string;
  link: string;
};

// This allows to add custom title as well
const routeMapping: Record<string, BreadcrumbItem[]> = {
  '/admin/overview': [{ title: 'Overview', link: '/admin/overview' }],
  '/admin/portfolio': [{ title: 'Edit portfolio', link: '/admin/portfolio' }],
  '/admin/employee': [
    { title: 'Dashboard', link: '/admin/overview' },
    { title: 'Employee', link: '/admin/employee' }
  ],
  '/admin/product': [
    { title: 'Dashboard', link: '/admin/overview' },
    { title: 'Product', link: '/admin/product' }
  ]
  // Add more custom mappings as needed
};

export function useBreadcrumbs() {
  const pathname = usePathname();

  const tab = useSearchParams().get('tab');
  const breadcrumbs = useMemo(() => {
    if (pathname === '/admin/tools') {
      const [id, title] = selectedSetting(tab);
      return [
        { title: 'Site settings', link: '/admin/tools' },
        { title, link: settingsUrl(id) }
      ];
    }
    // Check if we have a custom mapping for this exact path
    if (routeMapping[pathname]) {
      return routeMapping[pathname];
    }

    // If no exact match, fall back to generating breadcrumbs from the path
    const segments = pathname.split('/').filter(Boolean);
    return segments.map((segment, index) => {
      const path = `/${segments.slice(0, index + 1).join('/')}`;
      return {
        title: segment.charAt(0).toUpperCase() + segment.slice(1),
        link:
          path === '/admin'
            ? '/admin/overview'
            : path === '/admin/settings'
              ? '/admin/settings/profile'
              : path
      };
    });
  }, [pathname, tab]);

  return breadcrumbs;
}
