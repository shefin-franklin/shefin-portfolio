'use client';
import { lab, type Utility } from '../lab/registry';
import Link from 'next/link';
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Icons } from '@/components/icons';
import { ToolIcon } from '../tools/surface';
import { directory, toolIds, toolPath, type ToolId } from './catalog';
import collection from '../portfolio/collection.module.css';
import s from './studio.module.css';

const groups: Record<ToolId, string> = {
  ...(Object.fromEntries(Object.entries(lab).map(([k, v]) => [k, v.group])) as Record<
    Utility,
    string
  >),
  eventforge: 'Events',
  certificates: 'Events',
  resume: 'Documents',
  compare: 'Documents',
  study: 'Education',
  invoice: 'Documents',
  split: 'Data',
  csv: 'Data',
  pdf: 'Documents',
  image: 'Images',
  photo: 'Images',
  card: 'Sharing',
  bio: 'Sharing',
  shortener: 'Sharing',
  qr: 'Sharing',
  gradescope: 'Education',
  attendance: 'Education',
  contrast: 'Design'
};
const key = 'tools:pinned';
export function Directory({ title, description }: { title: string; description: string }) {
  const [q, search] = useState('');
  const [group, filter] = useState('All');
  const [pins, setPins] = useState<ToolId[]>([]);
  const [temporary, warn] = useState(false);
  function choose(value: string) {
    const url = new URL(location.href);
    if (value === 'All') url.searchParams.delete('group');
    else url.searchParams.set('group', value);
    window.history.replaceState(null, '', url);
    filter(value);
  }
  useEffect(() => {
    const syncGroup = () => {
      const value = new URLSearchParams(window.location.search).get('group');
      filter(
        value && (value === 'Pinned' || Object.values(groups).includes(value)) ? value : 'All'
      );
    };
    syncGroup();
    window.addEventListener('popstate', syncGroup);
    return () => window.removeEventListener('popstate', syncGroup);
  }, []);
  useEffect(() => {
    function read() {
      try {
        const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
        setPins(toolIds.filter((id) => Array.isArray(value) && value.includes(id)));
      } catch {
        warn(true);
      }
    }
    read();
    const sync = (event: StorageEvent) => {
      if (!event.key || event.key === key) read();
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  function toggle(id: ToolId) {
    const next = pins.includes(id) ? pins.filter((x) => x !== id) : [...pins, id];
    setPins(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      warn(false);
    } catch {
      warn(true);
    }
  }
  const words = q.toLowerCase().trim().split(/\s+/);
  const results = toolIds
    .filter((id) => {
      const tool = directory[id];
      const text = [tool.title, tool.description, groups[id], id].join(' ').toLowerCase();
      return (
        (group === 'All' || (group === 'Pinned' ? pins.includes(id) : groups[id] === group)) &&
        words.every((w) => text.includes(w))
      );
    })
    .toSorted((a, b) => Number(pins.includes(b)) - Number(pins.includes(a)));
  return (
    <>
      <div className={collection.intro}>
        <div>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        <div className='relative w-full sm:w-64'>
          <Icons.search
            size={17}
            aria-hidden
            className='text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2'
          />
          <Input
            className='h-10 pl-9'
            type='search'
            placeholder='Search tools'
            aria-label='Search tools'
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </div>
      </div>
      <div className={collection.toolbar}>
        <div className='flex flex-wrap gap-1' role='group' aria-label='Tool categories'>
          {['All', ...new Set(Object.values(groups)), 'Pinned'].map((name) => (
            <Button
              size='sm'
              key={name}
              aria-pressed={name === group}
              variant={name === group ? 'default' : 'ghost'}
              onClick={() => choose(name)}
            >
              {name === 'Pinned' && <Icons.bookmark />}
              {name}
            </Button>
          ))}
        </div>
        <span role='status' className='text-muted-foreground text-sm'>
          {results.length} {results.length === 1 ? 'tool' : 'tools'}
        </span>
      </div>
      {temporary && <p role='status'>Pins are temporary because browser storage is unavailable.</p>}
      {!results.length && (
        <div className='flex flex-col items-center gap-4 border border-dashed py-12'>
          <p>
            {group === 'Pinned' && !pins.length
              ? 'Use the bookmark on a tool to pin it in this browser.'
              : 'No matching tools.'}
          </p>
          <Button
            variant='outline'
            onClick={() => {
              choose('All');
              search('');
            }}
          >
            Show all tools
          </Button>
        </div>
      )}
      <ul className={s.directory}>
        {results.map((id) => {
          const tool = directory[id],
            pinned = pins.includes(id);
          return (
            <li key={id} className='relative'>
              <Link href={toolPath(id)} prefetch={false} className={s.tile}>
                <div className={s.row}>
                  <ToolIcon id={id} />
                </div>
                <h2>{tool.title}</h2>
                <p>{tool.description}</p>
                <span className='text-muted-foreground mt-3 inline-flex items-center gap-2 text-sm'>
                  Open tool <Icons.arrowRight size={16} aria-hidden />
                </span>
              </Link>
              <div className={collection.bookmark}>
                <Button
                  variant='ghost'
                  size='icon'
                  onClick={() => toggle(id)}
                  aria-pressed={pinned}
                  aria-label={'Pin ' + tool.title}
                  title={pinned ? 'Unpin from this browser' : 'Pin in this browser'}
                >
                  <Icons.bookmark fill={pinned ? 'currentColor' : 'none'} />
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
