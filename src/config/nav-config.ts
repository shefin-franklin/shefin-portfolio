import { settingsUrl, siteSettings } from './site-settings';
import { NavGroup } from '@/types';

/**
 * Navigation configuration with RBAC support
 *
 * This configuration is used for both the sidebar navigation and Cmd+K bar.
 * Items are organized into groups, each rendered with a SidebarGroupLabel.
 *
 * RBAC Access Control:
 * Each navigation item can have an `access` property that controls visibility
 * based on permissions, plans, features, roles, and organization context.
 *
 * Examples:
 *
 * 1. Require organization:
 *    access: { requireOrg: true }
 *
 * 2. Require specific permission:
 *    access: { requireOrg: true, permission: 'org:teams:manage' }
 *
 * 3. Require specific plan:
 *    access: { plan: 'pro' }
 *
 * 4. Require specific feature:
 *    access: { feature: 'premium_access' }
 *
 * 5. Require specific role:
 *    access: { role: 'admin' }
 *
 * 6. Multiple conditions (all must be true):
 *    access: { requireOrg: true, permission: 'org:teams:manage', plan: 'pro' }
 *
 * Note: The `visible` function is deprecated but still supported for backward compatibility.
 * Use the `access` property for new items.
 */
export const navGroups: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      {
        title: 'Reviews',
        url: '/admin/reviews',
        icon: 'checks',
        isActive: false,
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
      },
      {
        title: 'Dashboard',
        url: '/admin/overview',
        icon: 'dashboard',
        isActive: false,
        shortcut: ['g', 'd'],
        items: []
      },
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
      },
      {
        title: 'Chat',
        url: '/admin/chat',
        icon: 'chat',
        shortcut: ['c', 'c'],
        isActive: false,
        items: []
      },
      {
        title: 'AI Chat',
        url: '/admin/ai-chat',
        icon: 'sparkles',
        shortcut: ['a', 'i'],
        isActive: false,
        items: []
      }
    ]
  },
  {
    label: 'Elements',
    items: [
      {
        title: 'Forms',
        url: '#',
        icon: 'forms',
        isActive: false,
        items: [
          {
            title: 'Basic Form',
            url: '/admin/forms/basic',
            icon: 'forms',
            shortcut: ['f', 'f']
          },
          {
            title: 'Multi-Step Form',
            url: '/admin/forms/multi-step',
            icon: 'forms'
          },
          {
            title: 'Sheet & Dialog',
            url: '/admin/forms/sheet-form',
            icon: 'forms'
          },
          {
            title: 'Advanced Patterns',
            url: '/admin/forms/advanced',
            icon: 'forms'
          }
        ]
      },
      {
        title: 'React Query',
        url: '/admin/react-query',
        icon: 'code',
        isActive: false,
        items: []
      },
      {
        title: 'Icons',
        url: '/admin/elements/icons',
        icon: 'palette',
        isActive: false,
        items: []
      },
      {
        title: 'Error & Empty States',
        url: '/admin/elements/states',
        icon: 'warning',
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
          },
          {
            title: 'Login',
            shortcut: ['l', 'l'],
            url: '/auth/sign-in',
            icon: 'login'
          }
        ]
      }
    ]
  }
];
