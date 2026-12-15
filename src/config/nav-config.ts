import type { NavGroup, NavItem } from '@/types';
import { settingsUrl, siteSettings } from './site-settings';

const workspace: NavItem[] = [
  { title: 'Directory', url: '/admin/users', icon: 'teams' },
  { title: 'Products', url: '/admin/product', icon: 'product' },
  { title: 'Kanban', url: '/admin/kanban', icon: 'kanban' }
];

// The sidebar and command palette share one list. API permissions are enforced separately.
export function dashboardNavigation(portfolio: boolean): NavGroup[] {
  const management: NavItem[] = [
    { title: 'Authentication', url: '/admin/authentication', icon: 'lock' }
  ];
  if (portfolio) {
    management.push({
      title: 'Site settings',
      url: '/admin/tools',
      icon: 'settings',
      items: siteSettings.map(([id, title]) => ({ title, url: settingsUrl(id) }))
    });
    management.push({ title: 'Workspace', url: '#', icon: 'workspace', items: workspace });
  }
  return [
    { label: 'Overview', items: [{ title: 'Dashboard', url: '/admin', icon: 'dashboard' }] },
    portfolio
      ? {
          label: 'Content',
          items: [
            { title: 'Edit portfolio', url: '/admin/portfolio', icon: 'edit' },
            { title: 'Blog', url: '/admin/blog', icon: 'post' },
            { title: 'Projects', url: '/admin/projects', icon: 'code' }
          ]
        }
      : { label: 'Workspace', items: workspace },
    { label: 'Management', items: management }
  ];
}
