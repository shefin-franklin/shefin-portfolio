'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  IconBox,
  IconBell,
  IconLayoutDashboard,
  IconCode,
  IconClipboardText,
  IconStack2,
  IconSelector,
  IconChevronDown,
  IconFolder,
  IconIcons,
  IconAlertTriangle,
  IconBrandGithub,
  IconCircleHalf2,
  IconSearch,
  IconX,
  IconLayoutKanban,
  IconLayoutSidebar,
  IconMessage,
  IconPalette,
  IconCrown,
  IconUserCircle,
  IconArrowRight,
  IconSparkles,
  IconUsers
} from '@tabler/icons-react';
import { useShowcaseTheme } from './showcase-theme';
import { repo } from './repository';
import { THEMES } from '@/components/themes/theme.config';
import { AreaGraph } from '@/features/overview/components/area-graph';
import { OverviewSummary } from '@/features/overview/components/overview-summary';
import { ChannelsTile } from '@/features/overview/components/overview-tiles';
import { PieGraph } from '@/features/overview/components/pie-graph';
import { SalesList } from '@/features/overview/components/widgets';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import styles from './dashboard-preview.module.css';

const destinations = [
  [IconLayoutDashboard, 'Dashboard', 'overview'],
  [IconFolder, 'Workspaces', 'settings/account'],
  [IconBox, 'Product', 'product'],
  [IconUsers, 'Users', 'users'],
  [IconLayoutKanban, 'Kanban', 'kanban'],
  [IconMessage, 'Chat', 'chat'],
  [IconSparkles, 'AI Chat', 'ai-chat']
] as const;
const forms = [
  ['Basic Form', 'forms/basic'],
  ['Multi-Step Form', 'forms/multi-step'],
  ['Sheet & Dialog', 'forms/sheet-form'],
  ['Advanced Patterns', 'forms/advanced']
] as const;
const elements = [
  [IconCode, 'React Query', 'react-query'],
  [IconIcons, 'Icons', 'elements/icons'],
  [IconAlertTriangle, 'Error & Empty States', 'elements/states']
] as const;

function PreviewSearch() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        dialog.current?.showModal();
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);
  const pages = [
    ...[...destinations, ...elements].map(([, label, path]) => [label, path]),
    ...forms,
    ['Settings', 'settings'],
    ['Profile', 'settings/profile'],
    ['Notifications', 'notifications']
  ];
  const results = pages.filter(([label]) =>
    label.toLowerCase().includes(query.trim().toLowerCase())
  );
  return (
    <>
      <button className={styles.search} onClick={() => dialog.current?.showModal()}>
        <IconSearch size={16} />
        Search...<kbd>⌘K</kbd>
      </button>
      <dialog
        ref={dialog}
        className={styles.results}
        aria-label='Search dashboard'
        onClose={() => setQuery('')}
      >
        <div>
          <input
            type='search'
            aria-label='Search pages'
            placeholder='Search pages...'
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button aria-label='Close search' onClick={() => dialog.current?.close()}>
            <IconX size={18} />
          </button>
        </div>
        {results.length ? (
          results.map(([label, path]) => (
            <Link key={path} href={'/admin/' + path}>
              {label}
            </Link>
          ))
        ) : (
          <p>No matching pages</p>
        )}
      </dialog>
    </>
  );
}

export function DashboardPreview({ host }: { host: string }) {
  const { palette: activeTheme, choose, dark } = useShowcaseTheme();
  const [collapsed, setCollapsed] = useState(false);
  const sales = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [entered, setEntered] = useState(false);
  const charts = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    // Observe the stationary stage so scaling the frame cannot delay its own entrance.
    if (
      !window.IntersectionObserver ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      const id = requestAnimationFrame(() => {
        setEntered(true);
        setVisible(true);
      });
      return () => cancelAnimationFrame(id);
    }
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        if (entry.target === stage.current) setEntered(true);
        else setVisible(true);
        observer.unobserve(entry.target);
      }
    });
    observer.observe(stage.current!);
    observer.observe(charts.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={stage}
      className={styles.stage}
      data-entered={entered}
      aria-label='Dashboard preview'
      role='region'
    >
      <dialog ref={sales} className={styles.salesDialog} aria-label='Recent sales'>
        <div className='mb-4 flex items-center justify-between'>
          <strong>Recent sales</strong>
          <button aria-label='Close sales' onClick={() => sales.current?.close()}>
            <IconX size={18} />
          </button>
        </div>
        <SalesList />
      </dialog>
      <div className={styles.frame}>
        <div className={styles.browser}>
          <span aria-hidden>
            <i />
            <i />
            <i />
          </span>
          <Link href='/admin/overview'>
            <span>{host}/admin/overview</span>
          </Link>
        </div>
        <div className={styles.viewport}>
          <div className={styles.window} data-collapsed={collapsed}>
            <aside className={styles.sidebar} hidden={collapsed}>
              <div className={styles.brand}>
                <IconStack2 size={32} />
                <div>
                  Shefin<small>Pro plan</small>
                </div>
                <IconSelector size={15} />
              </div>
              <div className={styles.caption}>Overview</div>
              {destinations.map(([Icon, label, path]) => (
                <Link
                  key={path}
                  aria-current={path === 'overview' ? 'page' : undefined}
                  href={'/admin/' + path}
                >
                  <Icon size={16} />
                  {label}
                </Link>
              ))}
              <div className={styles.caption}>Elements</div>
              <details open>
                <summary>
                  <IconClipboardText size={16} />
                  Forms
                  <IconChevronDown size={16} />
                </summary>
                <div>
                  {forms.map(([label, path]) => (
                    <Link key={path} href={'/admin/' + path}>
                      {label}
                    </Link>
                  ))}
                </div>
              </details>
              {elements.map(([Icon, label, path]) => (
                <Link key={path} href={'/admin/' + path}>
                  <Icon size={16} />
                  {label}
                </Link>
              ))}
              <details className={styles.pro}>
                <summary>
                  <IconCrown size={16} />
                  Pro
                  <IconChevronDown size={16} />
                </summary>
                <div>
                  <Link href='/admin/ai-chat'>AI Chat</Link>
                </div>
              </details>
              <details open>
                <summary>
                  <IconUserCircle size={16} />
                  Account
                  <IconChevronDown size={16} />
                </summary>
                <div>
                  <Link href='/admin/settings/profile'>Profile</Link>
                  <Link href='/admin/notifications'>Notifications</Link>
                  <Link href='/admin/settings/profile'>Settings</Link>
                </div>
              </details>
            </aside>
            <div className={styles.canvas}>
              <div className={styles.toolbar}>
                <button
                  aria-label='Toggle preview sidebar'
                  aria-expanded={!collapsed}
                  onClick={() => setCollapsed(!collapsed)}
                >
                  <IconLayoutSidebar size={16} />
                </button>
                <span>Dashboard</span>
                <span>/</span>Overview
                <PreviewSearch />
                <a href={repo} aria-label='GitHub repository'>
                  <IconBrandGithub size={16} />
                </a>
                <button
                  aria-label='Toggle color mode'
                  onClick={(e) => choose(e, { mode: dark ? 'Light' : 'Dark' })}
                >
                  <IconCircleHalf2 size={16} />
                </button>
                <button className={styles.theme} popoverTarget='theme-picker'>
                  <IconPalette size={16} />
                  {THEMES.find((t) => t.value === activeTheme)?.name}
                  <IconSelector size={14} />
                </button>
                <Link
                  className={styles.bell}
                  href='/admin/notifications'
                  aria-label='Notifications, 3 in preview'
                >
                  <IconBell size={16} />
                  <b>3</b>
                </Link>
              </div>
              <div className={styles.body}>
                <div className={styles.welcome}>Welcome back</div>
                <div className={styles.subtitle}>Here’s how your business is doing.</div>
                <div ref={charts} className={styles.charts} data-visible={visible}>
                  {visible && (
                    <>
                      <OverviewSummary revenue={<AreaGraph />} />
                      <div className={styles.lower}>
                        <ChannelsTile className='col-span-2' />
                        <PieGraph />
                        <Card>
                          <CardHeader>
                            <CardTitle className='flex items-center justify-between'>
                              Recent sales
                              <button
                                className={styles.viewAll}
                                onClick={() => sales.current?.showModal()}
                              >
                                View all <IconArrowRight size={14} />
                              </button>
                            </CardTitle>
                            <CardDescription>265 sales this month</CardDescription>
                          </CardHeader>
                          <CardContent>
                            <SalesList limit={4} />
                          </CardContent>
                        </Card>
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
