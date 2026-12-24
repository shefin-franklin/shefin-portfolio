'use client';
import { buttonVariants } from '@/components/ui/button';

import { Icons } from '@/components/icons';
import QueryProvider from '@/components/layout/query-provider';
import { useToolMember } from '@/features/tools/member';
import { brandPath } from '@/features/artwork/letters';
import styles from './showcase.module.css';
import Link from 'next/link';
import { PortfolioLink } from '@/features/portfolio/portfolio-link';
import { usePathname } from 'next/navigation';
import { ThemePicker, useShowcaseTheme } from './showcase-theme';
import { type ReactNode } from 'react';

import type { Portfolio } from '#shared/portfolio-schema';
export function BrandMark() {
  // The fixed site mark doesn't need account artwork or its validation schemas.
  return (
    <svg width={24} height={24} viewBox='0 0 24 24' fill='currentColor' aria-hidden>
      <path d={brandPath} fillRule='evenodd' />
    </svg>
  );
}
export function Brand({ name, iconClassName }: { name: string; iconClassName?: string }) {
  return (
    <PortfolioLink className={styles.brand} href='/' aria-label={name + ' home'}>
      <b aria-hidden='true' className={iconClassName}>
        <BrandMark />
      </b>
      <span>{name}</span>
    </PortfolioLink>
  );
}
export function Art() {
  return (
    <div className={styles.orbit} aria-hidden>
      {[
        Icons.react,
        Icons.slashes,
        Icons.nextjs,
        Icons.typescript,
        Icons.tailwind,
        Icons.beach,
        Icons.diamond,
        Icons.account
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
  onBack,
  name,
  iconClassName,
  github
}: { children: ReactNode; iconClassName?: string } & (
  | {
      auth: true;
      onBack?: React.MouseEventHandler<HTMLAnchorElement>;
      name?: never;
      github?: never;
    }
  | ({ auth?: false; onBack?: never } & Pick<Portfolio, 'name' | 'github'>)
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
            <PortfolioLink
              onClickCapture={onBack}
              className={buttonVariants({ variant: 'ghost', className: styles.back })}
              href='/'
            >
              ← Back to home
            </PortfolioLink>
          ) : (
            <Brand name={name} iconClassName={iconClassName} />
          )}
          {!auth && (
            <nav>
              <PortfolioLink href='/#about'>About</PortfolioLink>
              <PortfolioLink
                href='/projects'
                aria-current={
                  section === 'projects' ||
                  section === 'gradescope' ||
                  section === 'qr' ||
                  section === 'url-shortener' ||
                  section === 'link-in-bio'
                    ? 'location'
                    : undefined
                }
              >
                Projects
              </PortfolioLink>
              <PortfolioLink
                href='/blog'
                aria-current={section === 'blog' ? 'location' : undefined}
              >
                Blog
              </PortfolioLink>
              <Link
                className='hidden min-[390px]:inline'
                href='/tools'
                aria-current={section === 'tools' ? 'location' : undefined}
                prefetch={false}
              >
                Tools
              </Link>
              <PortfolioLink href='/#education'>Education</PortfolioLink>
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
                  <Icons.github size={16} /> <span className={styles.githubLabel}>GitHub</span>
                </a>
              )}
              <PortfolioLink
                className={buttonVariants({ className: styles.solid })}
                href='/#contact'
              >
                Get in touch <Icons.arrowRight size={17} />
              </PortfolioLink>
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
  const tool = section === 'qr' || section === 'url-shortener' || section === 'link-in-bio';
  const { member, failed, refresh } = useToolMember(tool ? 'mirror' : 'header');
  const path = usePathname();
  const suffix = tool
    ? '?next=/' + section
    : path === '/tools/certificates' ||
        path === '/tools/resume' ||
        path.startsWith('/tools/eventforge')
      ? '?next=' + path
      : '';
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
  return (
    <div className={styles.access}>
      <Link
        href='/auth/account'
        prefetch={false}
        aria-label='My account'
        title='My account'
        className={buttonVariants({ variant: 'outline', size: 'icon' })}
      >
        <Icons.account aria-hidden className='size-5' />
      </Link>
    </div>
  );
}
