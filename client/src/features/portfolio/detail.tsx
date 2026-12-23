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
  const paragraphs = entryParagraphs(item.content);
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
          <div className='mt-6 flex flex-wrap items-center gap-3'>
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
        <Cover item={card} section={section} />
        <div className={s.prose}>
          {paragraphs.map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
        </div>
        {(!generator || item.url) && (
          <div className='flex flex-wrap items-center gap-3'>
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
