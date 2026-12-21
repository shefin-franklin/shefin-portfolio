import { Skeleton } from '@/components/ui/skeleton';

export default function DashboardLoading() {
  return (
    <div role='status' className='space-y-5 p-4 md:p-6'>
      <span className='sr-only'>Loading dashboard page…</span>
      <Skeleton className='h-8 w-48' />
      <Skeleton className='h-4 w-2/3 max-w-md' />
      <Skeleton className='h-64 w-full rounded-xl' />
    </div>
  );
}
