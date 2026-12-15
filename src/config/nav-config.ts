import { canEdit, isAdmin, type Role } from '../../server/src/workflow';
import type { NavGroup, NavItem } from '@/types';
import { settingsUrl, siteSettings } from './site-settings';

const workspace: NavItem[] = [
  { title: 'Directory', url: '/admin/users', icon: 'teams' },
  { title: 'Products', url: '/admin/product', icon: 'product' },
  { title: 'Kanban', url: '/admin/kanban', icon: 'kanban' }
];

// The sidebar and command palette share one list. API permissions are enforced separately.
export function dashboardNavigation(role: Role, portfolio: boolean): NavGroup[] {
  const admin = isAdmin(role);
  const main: NavItem[] = [];
  const content: NavItem[] = [];
  const management: NavItem[] = [];
  if (admin) main.push({ title: 'Dashboard', url: '/admin', icon: 'dashboard' });
  if (portfolio) {
    main.push({ title: 'Reviews', url: '/admin/reviews', icon: 'checks' });
    if (admin) content.push({ title: 'Edit portfolio', url: '/admin/portfolio', icon: 'edit' });
    if (canEdit(role, 'blog')) content.push({ title: 'Blog', url: '/admin/blog', icon: 'post' });
    if (canEdit(role, 'projects'))
      content.push({ title: 'Projects', url: '/admin/projects', icon: 'code' });
  }
  if (admin || role === 'Manager')
    management.push({ title: 'Authentication', url: '/admin/authentication', icon: 'lock' });
  if (admin && portfolio) {
    management.push({
      title: 'Site settings',
      url: '/admin/tools',
      icon: 'settings',
      items: siteSettings.map(([id, title]) => ({ title, url: settingsUrl(id) }))
    });
    management.push({ title: 'Workspace', url: '#', icon: 'workspace', items: workspace });
  }
  return [
    { label: 'Overview', items: main },
    portfolio ? { label: 'Content', items: content } : { label: 'Workspace', items: workspace },
    { label: 'Management', items: management }
  ].filter((group) => group.items.length);
}
