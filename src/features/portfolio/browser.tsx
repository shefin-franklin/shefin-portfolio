'use client';
import Link from 'next/link';
import { parseAsString, useQueryStates } from 'nuqs';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Icons } from '@/components/icons';
import { cn } from '@/lib/utils';
import { qrProject } from '../qr/project';
import { Cover, QrCover } from './cover';
import { postDate, type Summary, type Section } from './entries';
import s from './collection.module.css';

const filters = { q: parseAsString.withDefault(''), tag: parseAsString.withDefault('') };

/** Keep search and filter choices in the URL as fresh cards arrive. */
export function Browse({ section, items: published }: { section: Section; items: Summary[] }) {
  const [{ q, tag }, setFilters] = useQueryStates(filters);
  const blog = section === 'blog';
  const items = blog ? published : [qrProject, ...published];
  const noun = blog ? 'post' : 'project';
  const topics = [...new Set(items.flatMap((item) => item.topics))];
  const words = q.toLowerCase().trim().split(/\s+/);
  // If the last entry for a topic disappears, the old URL must not hide
  // all remaining public entries behind a filter that is no longer selectable.
  const activeTag = topics.includes(tag) ? tag : '';
  const results = items.filter((item) => {
    if (activeTag && !item.topics.includes(activeTag)) return false;
    const text = [item.title, item.summary, ...item.topics].join(' ').toLowerCase();
    return words.every((word) => text.includes(word));
  });
  return (
    <div className={cn(s.page, blog && s.blog)}>
      <div className={s.intro}>
        <div>
          <h1>{blog ? 'Blog' : 'Projects'}</h1>
          <p>
            {blog
              ? 'Field notes on building, testing and publishing for the web.'
              : 'A closer look at the interfaces and services I build, with links to the code.'}
          </p>
        </div>
        {items.length > 0 && (
          <div className='relative w-full sm:w-64'>
            <Icons.search
              size={17}
              aria-hidden
              className='text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2'
            />
            <Input
              type='search'
              value={q}
              onChange={(e) => void setFilters({ q: e.target.value })}
              placeholder={'Search ' + noun + 's'}
              aria-label={'Search ' + noun + 's'}
              className='h-10 pl-9'
            />
          </div>
        )}
      </div>
      {items.length > 0 && (
        <div className={s.toolbar}>
          <div
            className='flex min-w-0 flex-wrap gap-1'
            role='group'
            aria-label={blog ? 'Topics' : 'Technologies'}
          >
            {topics.length > 8 ? (
              <NativeSelect
                aria-label={blog ? 'Filter by topic' : 'Filter by technology'}
                value={activeTag}
                onChange={(e) => void setFilters({ tag: e.target.value || null })}
                className='max-w-full'
              >
                <NativeSelectOption value=''>
                  {blog ? 'All topics' : 'All technologies'}
                </NativeSelectOption>
                {topics.map((topic) => (
                  <NativeSelectOption key={topic} value={topic}>
                    {topic}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            ) : (
              topics.length > 0 &&
              ['', ...topics].map((t) => (
                <Button
                  key={t}
                  size='sm'
                  variant={t === activeTag ? 'default' : 'ghost'}
                  aria-pressed={t === activeTag}
                  className='max-w-full'
                  onClick={() => void setFilters({ tag: t || null })}
                >
                  <span className='truncate'>{t || 'All'}</span>
                </Button>
              ))
            )}
          </div>
          <span role='status' className='text-muted-foreground text-sm'>
            {results.length} {noun}
            {results.length === 1 ? '' : 's'}
          </span>
        </div>
      )}
      {results.length === 0 ? (
        <div className='flex flex-col items-center gap-4 rounded-xl border border-dashed py-14 text-center'>
          <Icons.search aria-hidden />
          <p>{items.length ? 'No matching ' + noun + 's.' : 'No ' + noun + 's published yet.'}</p>
          {items.length > 0 && (
            <Button variant='outline' onClick={() => void setFilters(null)}>
              Clear filters
            </Button>
          )}
        </div>
      ) : (
        <ul className={blog ? s.posts : s.grid}>
          {results.map((item) => (
            <li key={'href' in item ? item.href : item.slug}>
              <Link
                prefetch={false}
                className={s.entry}
                href={'href' in item ? item.href : '/' + section + '/' + item.slug}
              >
                {'href' in item ? (
                  <QrCover />
                ) : blog ? (
                  <div className={s.postCover}>
                    <Cover item={item} section={section} thumbnail />
                  </div>
                ) : (
                  <Cover item={item} section={section} />
                )}
                <div className={s.body}>
                  {blog && !('href' in item) && (
                    <div className={s.meta}>
                      {item.date && <time dateTime={item.date}>{postDate(item.date)}</time>}
                      <span className='inline-flex items-center gap-1.5'>
                        <Icons.clock size={15} aria-hidden />
                        {item.minutes} min read
                      </span>
                    </div>
                  )}
                  <h2>{item.title}</h2>
                  <p>{item.summary}</p>
                  {item.topics.length > 0 && (
                    <div className={s.tags}>
                      {item.topics.map((topic) => (
                        <span key={topic}>{topic}</span>
                      ))}
                    </div>
                  )}
                </div>
                <span className={s.action}>
                  {'href' in item ? 'Open generator' : !blog && 'Explore project'}
                  <Icons.arrowRight size={18} aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
