'use client';
import { buttonVariants } from '@/components/ui/button';

import { Icons } from '@/components/icons';
import QueryProvider from '@/components/layout/query-provider';
import { useToolMember } from '@/features/tools/member';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import styles from './showcase.module.css';
import Link from 'next/link';
import { SectionLink } from '@/features/portfolio/section-link';
import { usePathname } from 'next/navigation';
import { ThemePicker, useShowcaseTheme } from './showcase-theme';
import { type ReactNode } from 'react';
import {
  IconBrandGithub,
  IconArrowRight,
  IconBrandReact,
  IconBrandNextjs,
  IconBrandTypescript,
  IconBrandTailwind,
  IconBeach,
  IconUserCircle,
  IconDiamond,
  IconSlashes
} from '@tabler/icons-react';

import type { Portfolio } from '../../server/src/portfolio-schema';
export function BrandMark() {
  return (
    <svg width='24' height='24' aria-hidden='true' viewBox='0 0 24 24' fill='currentColor'>
      <path d='M22 2H8L2 8v2l4 4h10l-4 4H6l-4 4h14l6-6v-2l-4-4H8l4-4h6Z' />
    </svg>
  );
}
export function Brand({ name, iconClassName }: { name: string; iconClassName?: string }) {
  return (
    <Link className={styles.brand} href='/' aria-label={name + ' home'}>
      <b aria-hidden='true' className={iconClassName}>
        <BrandMark />
      </b>
      <span>{name}</span>
    </Link>
  );
}
export function Art() {
  return (
    <div className={styles.orbit} aria-hidden>
      {[
        IconBrandReact,
        IconSlashes,
        IconBrandNextjs,
        IconBrandTypescript,
        IconBrandTailwind,
        IconBeach,
        IconDiamond,
        IconUserCircle
      ].map((Icon, i) => (
        <i key={i}>
          {i === 3 ? <strong>TS</strong> : <Icon size={36} stroke={i === 1 ? 2.5 : 1.5} />}
        </i>
      ))}
    </div>
  );
}
export function Showcase({
  children,
  auth,
  name,
  iconClassName,
  github
}: { children: ReactNode; iconClassName?: string } & (
  | { auth: true; name?: never; github?: never }
  | ({ auth?: false } & Pick<Portfolio, 'name' | 'github'>)
)) {
  const theme = useShowcaseTheme();
  const section = usePathname().split('/')[1];
  return (
    <div
      className={styles.showcase}
      data-mode={theme.dark ? 'dark' : 'light'}
      data-auth={auth ?? false}
    >
      <header>
        <div className={styles.wrap}>
          {auth ? (
            <Link className={buttonVariants({ variant: 'ghost', className: styles.back })} href='/'>
              ← Back to home
            </Link>
          ) : (
            <Brand name={name} iconClassName={iconClassName} />
          )}
          {!auth && (
            <nav>
              <SectionLink section='about'>About</SectionLink>
              <Link
                href='/projects'
                aria-current={
                  section === 'projects' || section === 'qr' || section === 'url-shortener'
                    ? 'location'
                    : undefined
                }
              >
                Projects
              </Link>
              <Link href='/blog' aria-current={section === 'blog' ? 'location' : undefined}>
                Blog
              </Link>
              <SectionLink section='education'>Education</SectionLink>
            </nav>
          )}
          {!auth && (
            <div className={styles.links}>
              <ThemePicker {...theme} />
              {github && (
                <a
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  href={github}
                  aria-label='GitHub'
                >
                  <IconBrandGithub size={16} /> <span className={styles.githubLabel}>GitHub</span>
                </a>
              )}
              <SectionLink
                className={buttonVariants({ className: styles.solid })}
                section='contact'
              >
                Get in touch <IconArrowRight size={17} />
              </SectionLink>
              <QueryProvider>
                <AccountLinks section={section} />
              </QueryProvider>
            </div>
          )}
        </div>
      </header>
      {children}
      {auth && <ThemePicker {...theme} />}
    </div>
  );
}

function AccountLinks({ section }: { section: string }) {
  const tool = section === 'qr' || section === 'url-shortener';
  const { member, failed, refresh } = useToolMember(tool ? 'mirror' : 'header');
  const suffix = tool ? '?next=/' + section : '';
  if (failed)
    return (
      <button
        type='button'
        className={buttonVariants({ variant: 'outline', size: 'sm' })}
        title='Retry account check'
        onClick={() => void refresh()}
      >
        <Icons.refresh /> Retry
      </button>
    );
  if (member === undefined)
    return <span role='status' aria-label='Checking account' className={styles.placeholder} />;
  if (!member)
    return (
      <div className={styles.access}>
        <Link
          href={'/auth/sign-in' + suffix}
          className={buttonVariants({ variant: 'ghost', size: 'sm' })}
          prefetch={false}
        >
          Log in
        </Link>
        <Link
          href={'/auth/sign-up' + suffix}
          prefetch={false}
          className={buttonVariants({ variant: 'outline', size: 'sm' })}
        >
          Sign up
        </Link>
      </div>
    );
  const initials = member.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join('')
    .toUpperCase();
  return (
    <Link href='/auth/account' prefetch={false} title={member.name} aria-label='My account'>
      <Avatar>
        {member.photo && <AvatarImage src={member.photo} alt='' />}
        <AvatarFallback className='bg-primary text-primary-foreground text-xs'>
          {initials || '?'}
        </AvatarFallback>
      </Avatar>
    </Link>
  );
}
