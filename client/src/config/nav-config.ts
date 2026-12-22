import { settingsUrl, siteSettings } from './site-settings';
import { NavGroup } from '@/types';

// The sidebar and command palette share these routes.
export const navGroups: NavGroup[] = [
  {
    label: 'Manage',
    items: [
      {
        title: 'Dashboard',
        url: '/admin/overview',
        icon: 'dashboard',
        isActive: false,
        shortcut: ['g', 'd'],
        items: []
      },
      {
        title: 'Site settings',
        url: '/admin/tools',
        icon: 'settings',
        isActive: false,
        items: siteSettings.map(([id, title]) => ({ title, url: settingsUrl(id) }))
      },
      {
        title: 'Edit portfolio',
        url: '/admin',
        icon: 'edit',
        isActive: false,
        items: []
      },
      {
        title: 'Projects',
        url: '/admin/projects',
        icon: 'code',
        isActive: false,
        items: []
      },
      {
        title: 'Blog',
        url: '/admin/blog',
        icon: 'post',
        isActive: false,
        items: []
      }
    ]
  },
  {
    label: 'Workspace',
    items: [
      {
        title: 'Product',
        url: '/admin/product',
        icon: 'product',
        shortcut: ['p', 'p'],
        isActive: false,
        items: []
      },
      {
        title: 'Authentication',
        url: '/admin/authentication',
        icon: 'lock',
        isActive: false,
        items: []
      },
      {
        title: 'Users',
        url: '/admin/users',
        icon: 'teams',
        shortcut: ['u', 'u'],
        isActive: false,
        items: []
      },
      {
        title: 'Kanban',
        url: '/admin/kanban',
        icon: 'kanban',
        shortcut: ['k', 'k'],
        isActive: false,
        items: []
      }
    ]
  },
  {
    label: '',
    items: [
      {
        title: 'Account',
        url: '#',
        icon: 'account',
        isActive: true,
        items: [
          {
            title: 'Notifications',
            url: '/admin/notifications',
            icon: 'notification',
            shortcut: ['n', 'n']
          },
          {
            title: 'Settings',
            url: '/admin/settings/profile',
            icon: 'settings',
            shortcut: ['s', 's']
          }
        ]
      }
    ]
  }
];
