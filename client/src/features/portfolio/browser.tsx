'use client';
import { memo } from 'react';
import Link from 'next/link';
import { parseAsString, parseAsStringLiteral, useQueryStates } from 'nuqs';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Icons } from '@/components/icons';
import { cn } from '@/lib/utils';
import { BookmarkButton, BookmarkError, useBookmarks } from './bookmarks';
import { filterEntries, sortOptions, scopes } from './filter-entries';
import { Cover } from './cover';
import { PortfolioLink } from './portfolio-link';
import { postDate, type Summary, type Section } from './entries';
import s from './collection.module.css';

const CardCover = memo(Cover);
const filters = {
  scope: parseAsStringLiteral(scopes).withDefault('all'),
  saved: parseAsString.withDefault(''),
  q: parseAsString.withDefault(''),
  tag: parseAsString.withDefault(''),
  sort: parseAsStringLiteral(sortOptions).withDefault('default')
};

/** Keep search and filter choices in the URL as fresh cards arrive. */
export function Browse({ section, items }: { section: Section; items: Summary[] }) {
  const [options, setFilters] = useQueryStates(filters);
  const { q, sort, scope } = options;
  const bookmarks = useBookmarks();
  const blog = section === 'blog';
  const noun = blog ? 'post' : 'project';
  const { results, topics, activeTag, savedOnly, savedCount } = filterEntries(
    section,
    items,
    bookmarks.paths,
    options
  );
  const hasDates = items.some((item) => item.date);
  const choices = blog
    ? [
        ['all', 'Any length'],
        ['quick', '5 min or less'],
        ['long', 'Over 5 min']
      ]
    : [
        ['all', 'All projects'],
        ['demo', 'Live demo'],
        ['github', 'GitHub source']
      ];
  const selected = choices.some(([key]) => scope === key) ? scope : 'all';
  const order =
    (['shortest', 'longest'].includes(sort) && !blog) ||
    (['newest', 'oldest'].includes(sort) && !hasDates)
      ? 'default'
      : sort;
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
          {!blog && (
            <Link
              className='mt-3 inline-flex items-center gap-2 font-medium underline underline-offset-4'
              href='/tools'
            >
              Explore all tools <Icons.arrowRight size={16} />
            </Link>
          )}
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
          <div className='flex flex-wrap items-center gap-2'>
            <Button
              size='sm'
              variant={savedOnly ? 'default' : 'outline'}
              aria-pressed={savedOnly}
              onClick={() => void setFilters({ saved: savedOnly ? null : '1' })}
            >
              <Icons.bookmark aria-hidden /> Saved{savedCount > 0 && ' (' + savedCount + ')'}
            </Button>
            <NativeSelect
              aria-label={blog ? 'Reading time' : 'Project links'}
              value={selected}
              onChange={(e) =>
                void setFilters({ scope: scopes.find((v) => v === e.target.value) ?? 'all' })
              }
            >
              {choices.map(([key, label]) => (
                <NativeSelectOption key={key} value={key}>
                  {label}
                </NativeSelectOption>
              ))}
            </NativeSelect>
            <NativeSelect
              aria-label={'Sort ' + noun + 's'}
              value={order}
              onChange={(e) =>
                void setFilters({
                  sort: sortOptions.find((option) => option === e.target.value) ?? 'default'
                })
              }
            >
              <NativeSelectOption value='default'>Default order</NativeSelectOption>
              <NativeSelectOption value='title'>Title A–Z</NativeSelectOption>
              {hasDates && <NativeSelectOption value='newest'>Newest first</NativeSelectOption>}
              {hasDates && <NativeSelectOption value='oldest'>Oldest first</NativeSelectOption>}
              {blog && <NativeSelectOption value='longest'>Longest read</NativeSelectOption>}
              {blog && <NativeSelectOption value='shortest'>Shortest read</NativeSelectOption>}
            </NativeSelect>
            {results.length > 0 &&
              (q || activeTag || savedOnly || selected !== 'all' || order !== 'default') && (
                <Button variant='ghost' size='sm' onClick={() => void setFilters(null)}>
                  Clear filters
                </Button>
              )}
            <span role='status' className='text-muted-foreground text-sm'>
              {results.length} {noun}
              {results.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>
      )}
      <BookmarkError bookmarks={bookmarks} />
      {results.length === 0 ? (
        <div className='flex flex-col items-center gap-4 rounded-xl border border-dashed py-14 text-center'>
          {savedOnly && !savedCount && items.length ? (
            <>
              <Icons.bookmark aria-hidden />
              {bookmarks.failed ? (
                <Button variant='outline' onClick={() => void bookmarks.refresh()}>
                  Retry loading saved items
                </Button>
              ) : bookmarks.member === undefined ? (
                <p role='status'>Loading saved items…</p>
              ) : bookmarks.member === null ? (
                <Link
                  className='underline'
                  href={{ pathname: '/auth/sign-in', query: { next: '/' + section + '?saved=1' } }}
                >
                  Sign in to view saved {noun}s
                </Link>
              ) : (
                <p>No saved {noun}s available. Use the bookmark button to save one.</p>
              )}
            </>
          ) : (
            <>
              <Icons.search aria-hidden />
              <p>
                {items.length ? 'No matching ' + noun + 's.' : 'No ' + noun + 's published yet.'}
              </p>
            </>
          )}
          {items.length > 0 && (
            <Button
              variant='outline'
              onClick={() => {
                void setFilters(null);
              }}
            >
              Clear filters
            </Button>
          )}
        </div>
      ) : (
        <ul className={blog ? s.posts : s.grid}>
          {results.map((item) => (
            <li key={item.slug} className='relative'>
              <PortfolioLink className={s.entry} href={'/' + section + '/' + item.slug}>
                {blog ? (
                  <div className={s.postCover}>
                    <CardCover item={item} section={section} thumbnail />
                  </div>
                ) : (
                  <CardCover item={item} section={section} />
                )}
                <div className={s.body}>
                  {blog && (
                    <div className={s.meta}>
                      {item.date && <time dateTime={item.date}>{postDate(item.date)}</time>}
                      <span className='inline-flex items-center gap-1.5'>
                        <Icons.clock size={15} aria-hidden />
                        {item.minutes} min read
                      </span>
                    </div>
                  )}
                  {!blog && (item.hasDemo || item.hasSource) && (
                    <div className={s.meta}>
                      {item.hasDemo && <span>Live demo</span>}
                      {item.hasSource && <span>GitHub</span>}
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
                  {!blog && 'Explore project'}
                  <Icons.arrowRight size={18} aria-hidden />
                </span>
              </PortfolioLink>
              <div className={s.bookmark}>
                <BookmarkButton
                  compact
                  bookmarks={bookmarks}
                  path={'/' + section + '/' + item.slug}
                  title={item.title}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
