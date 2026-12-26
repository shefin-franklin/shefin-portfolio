import { gradeProject } from '#shared/grade-project';
import { bioProject } from '#shared/bio-project';
import Link from 'next/link';
import { PortfolioLink } from '@/features/portfolio/portfolio-link';
import { Icons } from '@/components/icons';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { DetailBookmark } from './bookmarks';
import { CopyLink } from './copy-link';
import { shortenerProject } from '#shared/shortener-project';
import { qrProject } from '#shared/qr-project';
import { ReaderTools } from './reader-tools';
import { Cover } from './cover';
import { entryParagraphs, summarize, postDate, type Entry, type Section } from './entries';
import s from './collection.module.css';

/** Render one entry and its optional successor without loading the rest of the collection. */
export function Detail({
  section,
  next,
  item,
  author,
  preview = false
}: {
  section: Section;
  next?: Pick<Entry, 'slug' | 'title'>;
  item: Entry;
  author: string;
  preview?: boolean;
}) {
  const blog = section === 'blog';
  const generator =
    !blog &&
    [gradeProject, bioProject, qrProject, shortenerProject].find(
      (project) => item.demo?.replace(/\/$/, '') === project.demo
    );
  const toolLabel =
    generator === gradeProject
      ? 'Open calculator'
      : generator === bioProject
        ? 'Open builder'
        : generator === shortenerProject
          ? 'Open shortener'
          : 'Open generator';
  // Reading time and artwork share a single pass through the article.
  const card = summarize(item);
  const { topics, date, minutes } = card;
  const source = URL.canParse(item.url) && new URL(item.url).hostname === 'github.com';
  const blocks = entryParagraphs(item.content)
    .flatMap((p) => p.split(/\r?\n(?=## )/))
    .flatMap((p) => {
      const match = /^## ([^\r\n]+)(?:\r?\n([\s\S]*))?$/.exec(p);
      return match
        ? [
            { heading: true, text: match[1] },
            ...(match[2] ? [{ heading: false, text: match[2] }] : [])
          ]
        : [{ heading: false, text: p }];
    });
  const headings = blocks.flatMap((block, i) =>
    block.heading ? [{ id: 'section-' + i, text: block.text }] : []
  );
  return (
    <div className={cn(s.page, s.detail)}>
      {!preview && (
        <div className={s.detailNav}>
          <PortfolioLink href={'/' + section} className={s.back}>
            <Icons.chevronLeft size={16} aria-hidden />
            {blog ? 'All posts' : 'All projects'}
          </PortfolioLink>
          <DetailBookmark path={'/' + section + '/' + item.slug} title={item.title} />
        </div>
      )}
      <div role='article' aria-labelledby='entry-title'>
        <div className={s.printLabel}>{blog ? 'Blog' : 'Project'}</div>
        <h1 id='entry-title'>{item.title}</h1>
        <div className={s.meta}>
          <span>
            By{' '}
            {preview ? (
              author
            ) : (
              <PortfolioLink href='/' rel='author' className='hover:underline'>
                {author}
              </PortfolioLink>
            )}
          </span>
          {date && <time dateTime={date}>{postDate(date)}</time>}
          {blog && <span>{minutes} min read</span>}
        </div>
        <p className={s.lead}>{item.summary}</p>
        {topics.length > 0 && (
          <div className={s.tags}>
            {topics.map((t) =>
              preview ? (
                <span key={t}>{t}</span>
              ) : (
                <PortfolioLink key={t} href={{ pathname: '/' + section, query: { tag: t } }}>
                  {t}
                </PortfolioLink>
              )
            )}
          </div>
        )}
        {generator && (
          <div className='mt-6 flex flex-wrap items-center gap-3 print:hidden'>
            {preview ? (
              <span className={buttonVariants()}>
                {toolLabel} <Icons.arrowRight />
              </span>
            ) : (
              <Link className={buttonVariants()} href={generator.app}>
                {toolLabel} <Icons.arrowRight />
              </Link>
            )}
            {!preview && <CopyLink />}
          </div>
        )}
        {!preview && <ReaderTools />}
        <Cover item={card} section={section} />
        <div className={s.prose}>
          {!preview && headings.length > 1 && (
            <details className={s.contents} open>
              <summary>On this page</summary>
              {headings.map((h) => (
                <a key={h.id} href={'#' + h.id}>
                  {h.text}
                </a>
              ))}
            </details>
          )}
          {blocks.map(({ heading, text }, i) => {
            if (heading)
              return (
                <h2 id={preview ? undefined : 'section-' + i} key={i}>
                  {text}
                </h2>
              );
            const lines = text.split(/\r?\n/);
            if (lines.every((line) => line.startsWith('- ')))
              return (
                <ul key={i}>
                  {lines.map((line, j) => (
                    <li key={j}>{line.slice(2)}</li>
                  ))}
                </ul>
              );
            return <p key={i}>{text}</p>;
          })}
        </div>
        {!preview && (item.url || (!blog && item.demo)) && (
          <div className={s.references}>
            {!blog && item.demo && (
              <p>
                Live demo · <a href={item.demo}>{item.demo}</a>
              </p>
            )}
            {item.url && (
              <p>
                {blog ? 'Related link' : source ? 'Source code' : 'Project'} ·{' '}
                <a href={item.url}>{item.url}</a>
              </p>
            )}
          </div>
        )}
        {(!generator || item.url) && (
          <div className='flex flex-wrap items-center gap-3 print:hidden'>
            {!blog && !generator && item.demo && (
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
            {!preview && !generator && <CopyLink />}
          </div>
        )}
      </div>
      {next && (
        <PortfolioLink className={s.next} href={'/' + section + '/' + next.slug}>
          <div>
            <span className='text-muted-foreground text-sm'>
              {blog ? 'Read next' : 'Next project'}
            </span>
            <h2>{next.title}</h2>
          </div>
          <Icons.arrowRight aria-hidden />
        </PortfolioLink>
      )}
    </div>
  );
}
