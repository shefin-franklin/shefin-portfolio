'use client';
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { date, useReport } from './shared';

type Notice = { id: string; event: string; at: string; actor?: string; status: number };
export function Notices() {
  const { data, error } = useReport<Notice[]>('notices', 4000);
  const seen = useRef<string[] | undefined>(undefined);
  useEffect(() => {
    if (!data) return;
    const previous = seen.current;
    seen.current = data.map((n) => n.id);
    if (previous)
      for (const item of data.filter((n) => !previous.includes(n.id)).slice(0, 3)) {
        if (item.status >= 400) toast.error(item.event);
        else toast.info(item.event);
      }
  }, [data]);
  return (
    <Popover>
      <PopoverTrigger render={<Button variant='ghost' size='sm' />}>
        Notifications{error ? ' · offline' : ''}
      </PopoverTrigger>
      <PopoverContent className='max-h-80 overflow-y-auto text-sm'>
        <strong>Latest updates</strong>
        {!data?.length && <p>{error?.message ?? 'No recent updates.'}</p>}
        {data?.map((n) => (
          <div key={n.id} className='border-b py-2 wrap-anywhere'>
            {n.event}
            <div className='text-xs text-muted-foreground'>
              {n.actor} · {date(n.at)}
            </div>
          </div>
        ))}
      </PopoverContent>
    </Popover>
  );
}
