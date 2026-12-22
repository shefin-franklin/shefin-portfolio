import { backend, getApplications } from '@/lib/backend';
import Link from 'next/link';
import PageContainer from '@/components/layout/page-container';
import {
  ActivityTile,
  ChannelsTile,
  TopProductsTile
} from '@/features/overview/components/overview-tiles';
import { OverviewSummary } from '@/features/overview/components/overview-summary';
import React from 'react';

export default async function OverViewLayout({
  sales,
  pie_stats,
  bar_stats,
  area_stats
}: {
  sales: React.ReactNode;
  pie_stats: React.ReactNode;
  bar_stats: React.ReactNode;
  area_stats: React.ReactNode;
}) {
  const metrics = await backend<{
    products: number;
    users: number;
    openTasks: number;
    completedTasks: number;
  }>('/overview');
  const cards = [
    ['Products', metrics.products, 'product'],
    ['Directory users', metrics.users, 'users'],
    ['Open tasks', metrics.openTasks, 'kanban'],
    ['Completed tasks', metrics.completedTasks, 'kanban']
  ] as const;
  return (
    <PageContainer>
      <div className='flex flex-1 flex-col gap-4'>
        <div>
          <h2 className='text-2xl font-bold tracking-tight'>
            {(await getApplications()).current.name}
          </h2>
        </div>
        <div className='grid grid-cols-2 gap-4 lg:grid-cols-4'>
          {cards.map(([label, value, path]) => (
            <Link
              key={label}
              href={'/admin/' + path}
              className='bg-card hover:bg-accent rounded-xl border p-4'
            >
              <span className='text-muted-foreground text-sm'>{label}</span>
              <strong className='block text-2xl'>{value}</strong>
            </Link>
          ))}
        </div>
        <h3 className='font-semibold'>Sample business analytics</h3>
        <OverviewSummary revenue={area_stats} />
        <div className='grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-flow-dense lg:grid-cols-4'>
          <ChannelsTile className='md:col-span-2' />
          <div>{pie_stats}</div>
          <div>{sales}</div>

          <div className='md:col-span-2'>{bar_stats}</div>
          <ActivityTile />
          <TopProductsTile />
        </div>
      </div>
    </PageContainer>
  );
}
