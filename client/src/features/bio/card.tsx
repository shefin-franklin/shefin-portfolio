import Image from 'next/image';
import { Icons } from '@/components/icons';
import { normalizeDestination } from '#shared/short-links';
import type { BioPage, PublishedBio } from '#shared/bio';
import s from './bio.module.css';

// Self-contained SVG keeps cover art and colours identical on the phone and public page.
export function Landscape() {
  return (
    <svg className={s.art} viewBox='0 0 420 160' preserveAspectRatio='xMidYMid slice' aria-hidden>
      <circle cx='291' cy='77' r='51' fill='var(--sun)' />
      <path
        d='M0 95 70 54 113 81 162 42 241 99 278 86 316 98 367 56 420 76V160H0Z'
        fill='var(--ridge)'
      />
      <path d='M0 75Q58 84 108 110T208 113Q290 83 331 107L420 65V160H0Z' fill='var(--hill)' />
      <path d='M0 94Q49 101 115 133T270 126Q357 90 420 106V160H0Z' fill='var(--land)' />
      <g stroke='var(--land)' strokeWidth='2.2' strokeLinecap='round' fill='none'>
        <path d='M94 39q7-1 11 5 2-7 9-8M124 25q5-1 8 3 2-5 7-6M143 41q4-1 7 3 2-5 6-5' />
      </g>
    </svg>
  );
}

function Brand({ host }: { host: string }) {
  const Icon =
    host === 'github.com'
      ? Icons.github
      : host === 'linkedin.com'
        ? Icons.linkedin
        : host === 'instagram.com'
          ? Icons.instagram
          : host === 'youtube.com' || host === 'youtu.be'
            ? Icons.youtube
            : Icons.link;
  return <Icon aria-hidden size={20} />;
}

export function BioCard({
  page,
  preview,
  click
}: {
  page: BioPage | PublishedBio;
  preview?: boolean;
  click?: (id: string) => void;
}) {
  const Heading = preview ? 'h2' : 'h1';
  return (
    <div className={s.card} data-color={page.palette} data-font={page.font}>
      <div className={s.cover} data-bg={page.background}>
        {page.background === 'landscape' && <Landscape />}
      </div>
      <div className={s.identity}>
        <div className={s.portrait}>
          {page.photo ? (
            <Image unoptimized src={page.photo} width={88} height={88} alt='' />
          ) : page.name.trim() ? (
            page.name
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((word) => Array.from(word)[0])
              .join('')
              .toUpperCase()
          ) : (
            <Icons.user size={32} />
          )}
        </div>
        <Heading>{page.name || 'Your name'}</Heading>
        <span>@{page.handle || 'username'}</span>
        {page.intro && <p>{page.intro}</p>}
      </div>
      <div className={s.links}>
        {page.links.map(({ id, label, url }) => {
          const href = normalizeDestination(url);
          const host = href ? new URL(href).hostname.replace(/^www\./, '') : '';
          const contents = (
            <>
              <Brand host={host} />
              <div>
                <strong>{label || 'Link title'}</strong>
                <small>{host || 'Website'}</small>
              </div>
              <Icons.externalLink size={17} aria-hidden />
            </>
          );
          return preview || !href ? (
            <div key={id}>{contents}</div>
          ) : (
            <a
              key={id}
              href={href}
              rel='ugc nofollow noopener noreferrer'
              target='_blank'
              onClick={() => click?.(id)}
            >
              {contents}
            </a>
          );
        })}
        {!page.links.length && (
          <p className={s.subtle}>
            {preview ? 'Your visible links will appear here.' : 'No links available right now.'}
          </p>
        )}
      </div>
    </div>
  );
}
