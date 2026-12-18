import Link from 'next/link';
import { Icons } from '@/components/icons';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CopyLink } from './copy-link';
import { Cover } from './cover';
import { summarize, postDate, type Entry, type Section } from './entries';
import s from './collection.module.css';

export function Detail({
  section,
  items,
  item,
  author,
  preview = false
}: {
  section: Section;
  items: Entry[];
  item: Entry;
  author: string;
  preview?: boolean;
}) {
  const blog = section === 'blog';
  const { topics, date, minutes } = summarize(item);
  const next = items.length > 1 ? items[(items.indexOf(item) + 1) % items.length] : null;
  const source = URL.canParse(item.url) && new URL(item.url).hostname === 'github.com';
  // Older saved samples contain escaped paragraph separators.
  const paragraphs = item.content.split(/(?:\r?\n){2,}|\\n\\n/).filter(Boolean);
  return (
    <div className={cn(s.page, s.detail)}>
      {!preview && (
        <Link href={'/' + section} className={s.back}>
          <Icons.chevronLeft size={16} aria-hidden />
          {blog ? 'All posts' : 'All projects'}
        </Link>
      )}
      <div role='article' aria-labelledby='entry-title'>
        <h1 id='entry-title'>{item.title}</h1>
        {blog && (
          <div className={s.meta}>
            <span>By {author}</span>
            {date && <time dateTime={date}>{postDate(date)}</time>}
            <span>{minutes} min read</span>
          </div>
        )}
        <p className={s.lead}>{item.summary}</p>
        {topics.length > 0 && (
          <div className={s.tags}>
            {topics.map((t) =>
              preview ? (
                <span key={t}>{t}</span>
              ) : (
                <Link
                  prefetch={false}
                  key={t}
                  href={{ pathname: '/' + section, query: { tag: t } }}
                >
                  {t}
                </Link>
              )
            )}
          </div>
        )}
        <Cover item={item} section={section} />
        <div className={s.prose}>
          {paragraphs.map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
        </div>
        <div className='flex flex-wrap items-center gap-3'>
          {!blog && item.demo && (
            <a className={cn(buttonVariants())} href={preview ? undefined : item.demo}>
              Live demo <Icons.externalLink />
            </a>
          )}
          {item.url && (
            <a
              className={cn(buttonVariants({ variant: 'outline' }))}
              href={preview ? undefined : item.url}
            >
              {blog ? 'Related link' : source ? 'View on GitHub' : 'View project'}{' '}
              {source ? <Icons.github /> : <Icons.externalLink />}
            </a>
          )}
          {!preview && <CopyLink />}
        </div>
      </div>
      {next && (
        <Link className={s.next} href={'/' + section + '/' + next.slug}>
          <div>
            <span className='text-muted-foreground text-sm'>
              {blog ? 'Read next' : 'Next project'}
            </span>
            <h2>{next.title}</h2>
          </div>
          <Icons.arrowRight aria-hidden />
        </Link>
      )}
    </div>
  );
}
