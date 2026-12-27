'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Icons } from '@/components/icons';
import { ToolIcon } from '../tools/surface';
import { directory, findTools, groups, parseGroup, toolPath, type Group } from './catalog';
import { useSearchParams } from 'next/navigation';
import { ToolArt } from './tool-art';
import { usePins } from './use-pins';
import collection from '../portfolio/collection.module.css';
import s from './studio.module.css';

const filters: Group[] = ['All', ...groups, 'Pinned'];
function choose(group: Group) {
  const url = new URL(location.href);
  if (group === 'All') url.searchParams.delete('group');
  else url.searchParams.set('group', group);
  window.history.replaceState(null, '', url);
}

export function Directory({ title, description }: { title: string; description: string }) {
  const [q, search] = useState('');
  const group = parseGroup(useSearchParams().get('group'));
  const { pins, toggle, temporary } = usePins();
  const results = findTools(q, group, pins);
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
          {filters.map((name) => (
            <Button
              size='sm'
              className='min-h-9 rounded-full px-3'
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
                <div>
                  {group === 'All' && !q.trim() && !pins.length && <ToolArt id={id} />}
                  <div className={s.toolMeta}>
                    <ToolIcon id={id} />
                    {tool.group}
                  </div>
                </div>
                <h2>
                  {tool.title}
                  <Icons.arrowRight size={18} aria-hidden />
                </h2>
                <p>{tool.description}</p>
              </Link>
              <div className={collection.bookmark}>
                <Button
                  variant='ghost'
                  size='icon'
                  onClick={() => toggle(id)}
                  aria-pressed={pinned}
                  aria-label={(pinned ? 'Unpin ' : 'Pin ') + tool.title}
                  title={pinned ? 'Unpin from this browser' : 'Pin in this browser'}
                >
                  {pinned ? <Icons.bookmarked /> : <Icons.bookmark />}
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
