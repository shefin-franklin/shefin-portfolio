import { Notices } from '@/features/site-tools/notices';
import Link from 'next/link';
import { canEdit, type Role } from '../../../server/src/workflow';
import { DashboardState } from '@/components/layout/dashboard-state';
import { backend, getApplications } from '@/lib/backend';
import KBar from '@/components/kbar';
import AppSidebar from '@/components/layout/app-sidebar';
import Header from '@/components/layout/header';
import { InfoSidebar } from '@/components/layout/info-sidebar';
import { InfobarProvider } from '@/components/ui/infobar';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import type { Metadata } from 'next';
import type { CSSProperties } from 'react';
import { cookies } from 'next/headers';

export const metadata: Metadata = {
  title: 'Shefin Dashboard',
  description: 'Basic dashboard with Next.js and Shadcn',
  robots: {
    index: false,
    follow: false
  }
};

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { apps, current } = await getApplications();
  const { role } = await backend<{ role: Role }>('/admin/team');
  if (role !== 'Owner' && role !== 'Admin')
    return (
      <div data-application-id='portfolio'>
        <nav className='flex flex-wrap items-center gap-5 border-b p-4 text-sm font-medium'>
          <strong>{role}</strong>
          <Notices />
          <Link href='/admin/reviews'>Reviews</Link>
          {role === 'Manager' && <Link href='/admin/authentication'>Authentication</Link>}
          {canEdit(role, 'blog') && <Link href='/admin/blog'>Blog</Link>}
          {canEdit(role, 'projects') && <Link href='/admin/projects'>Projects</Link>}
          <Link className='ml-auto' href='/auth/account'>
            Account
          </Link>
        </nav>
        <main data-slot='page-scroller' className='mx-auto max-w-7xl'>
          {children}
        </main>
      </div>
    );
  const {
    kanban: board,
    chat,
    notifications
  } = await backend<Record<'kanban' | 'chat' | 'notifications', Record<string, unknown> | null>>(
    '/state'
  );
  // Persisting the sidebar state in the cookie.
  const cookieStore = await cookies();
  const defaultOpen = cookieStore.get('sidebar_state')?.value !== 'false';
  return (
    <KBar portfolio={current.id === 'portfolio'}>
      {/* Fixed-height shell: the sidebar sits on the --sidebar canvas and the page is an
          inset panel with a single scroller, so nothing needs calc(100vh - header) maths.
          The 2.375rem icon rail leaves 12px either side of the 32px icons. */}
      <SidebarProvider
        data-application-id={current.id}
        defaultOpen={defaultOpen}
        className='h-dvh'
        style={{ '--sidebar-width-icon': '2.375rem' } as CSSProperties}
      >
        <a
          href='#main-content'
          className='bg-background ring-ring sr-only rounded-md px-3 py-2 text-sm font-medium shadow focus:not-sr-only focus:absolute focus:top-2 focus:start-2 focus:z-50 focus:ring-2'
        >
          Skip to content
        </a>
        <DashboardState board={board} chat={chat} notifications={notifications} />
        <AppSidebar apps={apps} current={current} />
        <SidebarInset
          id='main-content'
          tabIndex={-1}
          // Collapsed, the icon rail box is 2px wider than its spacer: a 2px margin (not the
          // default 8px) leaves the same 8px gap on both sides of the rail
          className='md:ring-foreground/10 min-h-0 min-w-0 overflow-hidden outline-none md:ring-1 md:peer-data-[variant=inset]:peer-data-[state=collapsed]:ml-0.5'
        >
          <Header />
          <InfobarProvider defaultOpen={false} className='min-h-0'>
            <div
              data-slot='page-scroller'
              className='flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto'
            >
              {current.id === 'portfolio' && (
                <div className='mx-6 mt-3 flex items-center justify-between gap-3'>
                  <Link
                    className='w-fit text-sm font-medium underline underline-offset-4'
                    href='/admin/reviews'
                  >
                    Review queue →
                  </Link>
                  <Notices />
                </div>
              )}
              {children}
            </div>
            <InfoSidebar side='right' />
          </InfobarProvider>
        </SidebarInset>
      </SidebarProvider>
    </KBar>
  );
}
