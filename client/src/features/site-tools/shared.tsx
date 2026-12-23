import { LoadingStatus } from '@/components/loading-ring';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { RequestError } from '@/lib/http';
import { apiClient } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import type { ReactNode } from 'react';

export const date = (value: string) => new Date(value).toLocaleString();
export function localTime(value?: string) {
  if (!value) return '';
  const time = new Date(value);
  return new Date(time.getTime() - time.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
export function useReport<T>(path: string, interval?: number) {
  return useQuery({
    queryKey: ['tools', path],
    queryFn: () => apiClient<T>('/admin/tools/' + path),
    refetchInterval: interval,
    retry: false,
    gcTime: 0
  });
}
export function Report<T>({
  path,
  children,
  interval,
  showEmpty = false
}: {
  path: string;
  children: (data: T) => ReactNode;
  interval?: number;
  showEmpty?: boolean;
}) {
  const query = useReport<T>(path, interval);
  // Hide cached reports after authorization ends or a retained item expires.
  if (
    query.error &&
    (query.data === undefined ||
      (query.error instanceof RequestError && [401, 403, 404, 410].includes(query.error.status)))
  )
    return (
      <div role='alert'>
        {query.error.message}{' '}
        <Button variant='outline' onClick={() => query.refetch()}>
          Retry
        </Button>
      </div>
    );
  if (!query.data) return <LoadingStatus>Loading…</LoadingStatus>;
  if (!showEmpty && Array.isArray(query.data) && !query.data.length)
    return <p className='text-muted-foreground'>Nothing to show yet.</p>;
  return (
    <div className='divide-y text-sm wrap-anywhere'>
      {query.error && (
        <p role='status' className='pb-3 text-muted-foreground'>
          Showing the last available data.{' '}
          <button className='underline' type='button' onClick={() => query.refetch()}>
            Retry
          </button>
        </p>
      )}
      {children(query.data)}
    </div>
  );
}
type Change = { path: string; body?: unknown; method?: string; message?: string };
export function useChange<T = unknown>() {
  const client = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: ({ path, body, method = 'POST' }: Change) =>
      apiClient<T>('/admin/tools/' + path, { method, body: JSON.stringify(body) }),
    onError: (error) => toast.error(error.message),
    onSuccess: (_, change) => {
      if (change.message) toast.success(change.message);
      if (change.path !== 'factor' && change.path !== 'inspect' && change.path !== 'check')
        void client.invalidateQueries({ queryKey: ['tools'] });
    }
  });
}
export function Row({
  title,
  note,
  children
}: {
  title: ReactNode;
  note?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className='flex flex-wrap items-center gap-3 py-4'>
      <div className='mr-auto min-w-0 space-y-1'>
        <div className='font-medium'>{title}</div>
        {note && <div className='text-muted-foreground text-sm'>{note}</div>}
      </div>
      {children}
    </div>
  );
}
