import { Contact } from '@/features/portfolio/visitor';
import Link from 'next/link';
import {
  IconArrowRight,
  IconArrowUpRight,
  IconMail,
  IconSchool,
  IconNotes
} from '@tabler/icons-react';
import { buttonVariants } from '@/components/ui/button';
import styles from './showcase.module.css';
import { Art } from './showcase';
import { profileLinks } from '../../server/src/portfolio-schema';
import { StructuredData, details } from '@/features/portfolio/metadata';
import { getSite } from '@/features/portfolio/public-site';
import { Frame, Entries } from './portfolio';
export const generateMetadata = () => details();
export default async function Page() {
  const site = await getSite();
  return (
    <Frame site={site}>
      <StructuredData site={site} />
      <div id='about' className={[styles.hero, styles.wrap].join(' ')}>
        <Art />
        <a className={styles.student} href='#education'>
          <IconSchool size={18} /> {site.degree}
        </a>
        <h1>{site.name}</h1>
        <p>{site.bio}</p>
        <div className={styles.actions}>
          <Link href='#projects' className={buttonVariants({ size: 'lg' })}>
            View projects <IconArrowRight />
          </Link>
          <Link href='/blog' className={buttonVariants({ variant: 'outline', size: 'lg' })}>
            <IconNotes /> Read blog
          </Link>
        </div>
      </div>
      <div className={styles.wrap}>
        <div id='projects' className={styles.work}>
          <Entries section='projects' site={site} home />
        </div>
        {site.blog.length > 0 && <Entries section='blog' site={site} home />}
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
              {profileLinks(site, site.contactUrl).map(({ label, url }) => (
                <a key={url} href={url} rel='me'>
                  {label} <IconArrowUpRight size={16} />
                </a>
              ))}
            </div>
            <Contact />
          </section>
        </div>
      </div>
    </Frame>
  );
}
