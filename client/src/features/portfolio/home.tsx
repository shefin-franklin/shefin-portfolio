import { Contact } from './contact';
import {
  IconArrowRight,
  IconArrowUpRight,
  IconMail,
  IconSchool,
  IconNotes
} from '@tabler/icons-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import type { VisiblePage } from '#shared/public-page';
import { Art } from '@/components/showcase/showcase';
import styles from '@/components/showcase/showcase.module.css';
import { Cover } from './cover';
import { PortfolioLink } from './portfolio-link';
import { Icons } from '@/components/icons';
import { postDate, type Section } from './entries';

type HomePage = Extract<VisiblePage, { kind: 'home' }>;

/** Keep the contact dialog mounted as new profile text and cards arrive. */
export function Home({ page }: { page: HomePage }) {
  const site = page.profile;
  return (
    <>
      <div
        id='about'
        className={cn(styles.hero, styles.wrap, site.christmas?.enabled && styles.village)}
      >
        <Art />
        <a className={styles.student} href='#education'>
          <IconSchool size={18} /> {site.degree}
        </a>
        <h1>{site.name}</h1>
        <p>{site.bio}</p>
        <div className={styles.actions}>
          <PortfolioLink href='#projects' className={buttonVariants({ size: 'lg' })}>
            View projects <IconArrowRight />
          </PortfolioLink>
          <PortfolioLink
            href='/blog'
            className={buttonVariants({ variant: 'outline', size: 'lg' })}
          >
            <IconNotes /> Read blog
          </PortfolioLink>
        </div>
      </div>
      <div className={styles.wrap}>
        <div id='projects' className={styles.work}>
          <Entries section='projects' page={page} />
        </div>
        {page.blog.length > 0 && <Entries section='blog' page={page} />}
        <div className={styles.personal}>
          <section id='education'>
            <IconSchool size={30} />
            <h2>Education</h2>
            <p>{site.college}</p>
            <small>{site.degree}</small>
          </section>
          <section id='contact'>
            <IconMail size={30} />
            <h2>Get in touch</h2>
            <div className='flex flex-wrap gap-x-5 gap-y-2'>
              <a href={site.contactUrl}>
                {site.contact}
                <IconArrowUpRight size={16} />
              </a>
              {site.otherLinks.map(({ label, url }) => (
                <a key={url} href={url} rel='me'>
                  {label} <IconArrowUpRight size={16} />
                </a>
              ))}
            </div>
            <Contact />
          </section>
        </div>
      </div>
    </>
  );
}

/** The API already limits each home section to three published summaries. */
function Entries({ page, section }: { page: HomePage; section: Section }) {
  const projects = section === 'projects';
  const items = page[section];
  return (
    <div className={styles.entries}>
      <div className={styles.sectionTitle}>
        <h2>{section === 'projects' ? 'Selected projects' : 'Latest writing'}</h2>
        <PortfolioLink href={'/' + section}>
          All {section === 'projects' ? 'projects' : 'posts'} <Icons.arrowRight size={17} />
        </PortfolioLink>
      </div>
      {items.length === 0 && (
        <p>{section === 'projects' ? 'No projects published yet.' : 'No posts published yet.'}</p>
      )}
      <div className={projects ? styles.projectGrid : styles.writing}>
        {items.map((item) => {
          const { topics, minutes } = item;
          return (
            <PortfolioLink
              className={styles.entry}
              href={'/' + section + '/' + item.slug}
              key={item.slug}
            >
              {projects ? (
                <Cover item={item} section={section} />
              ) : (
                <div className={styles.thumbnail}>
                  <Cover item={item} section={section} thumbnail />
                </div>
              )}
              <div className={projects ? styles.projectBody : styles.story}>
                {!projects && (
                  <div className={styles.byline}>
                    {topics[0] && <strong>{topics[0]}</strong>}
                    {item.date && <time dateTime={item.date}>{postDate(item.date)}</time>}
                    <span>
                      <Icons.clock size={14} /> {minutes} min read
                    </span>
                  </div>
                )}
                <h3>{item.title}</h3>
                <p>{item.summary}</p>
                {projects && topics.length > 0 && (
                  <div className={styles.projectTags}>
                    {topics.map((topic) => (
                      <span key={topic}>{topic}</span>
                    ))}
                  </div>
                )}
                {projects && (
                  <span className={styles.readMore}>
                    Explore project <Icons.arrowRight size={16} />
                  </span>
                )}
              </div>
              {!projects && <Icons.arrowRight size={20} />}
            </PortfolioLink>
          );
        })}
      </div>
    </div>
  );
}
