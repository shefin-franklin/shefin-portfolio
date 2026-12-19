'use client';
import { buttonVariants } from '@/components/ui/button';

import styles from './showcase.module.css';
import Link from 'next/link';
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
export function Brand({ name, iconClassName }: { name: string; iconClassName?: string }) {
  return (
    <Link className={styles.brand} href='/' aria-label={name + ' home'}>
      <b aria-hidden='true' className={iconClassName}>
        <svg width='22' height='22' viewBox='0 0 24 24' fill='currentColor'>
          <path d='M22 2H8L2 8v2l4 4h10l-4 4H6l-4 4h14l6-6v-2l-4-4H8l4-4h6Z' />
        </svg>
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
              <Link href='/#about'>About</Link>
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
              <Link href='/#education'>Education</Link>
            </nav>
          )}
          {!auth && (
            <div className={styles.links}>
              <ThemePicker {...theme} />
              {section !== 'qr' && section !== 'url-shortener' && (
                <Link
                  href='/auth/account'
                  prefetch={false}
                  title='My account'
                  aria-label='My account'
                  className={buttonVariants({ variant: 'outline', size: 'icon' })}
                >
                  <IconUserCircle size={18} />
                </Link>
              )}
              {github && (
                <a
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  href={github}
                  aria-label='GitHub'
                >
                  <IconBrandGithub size={16} /> <span className={styles.githubLabel}>GitHub</span>
                </a>
              )}
              <Link className={buttonVariants({ className: styles.solid })} href='/#contact'>
                Get in touch <IconArrowRight size={17} />
              </Link>
            </div>
          )}
        </div>
      </header>
      {children}
      {auth && <ThemePicker {...theme} />}
    </div>
  );
}
