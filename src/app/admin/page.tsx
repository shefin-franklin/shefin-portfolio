import Link from 'next/link';
import PageContainer from '@/components/layout/page-container';
import { backend, getApplications } from '@/lib/backend';
import { PortfolioDashboard } from '@/features/portfolio/admin/dashboard';

export const metadata = { title: 'Dashboard' };

export default async function Admin() {
  const { current } = await getApplications();
  if (current.id === 'portfolio') return <PortfolioDashboard />;

  const metrics = await backend<{
    products: number;
    users: number;
    openTasks: number;
    completedTasks: number;
  }>('/overview');
  const cards = [
    ['Products', metrics.products, 'product'],
    ['Directory entries', metrics.users, 'users'],
    ['Open tasks', metrics.openTasks, 'kanban'],
    ['Completed tasks', metrics.completedTasks, 'kanban']
  ] as const;
  return (
    <PageContainer pageTitle={current.name} pageDescription='Workspace overview'>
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
    </PageContainer>
  );
}
