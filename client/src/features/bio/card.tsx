import Image from 'next/image';
import { Icons } from '@/components/icons';
import { normalizeDestination } from '#shared/short-links';
import type { BioPage, PublishedBio } from '#shared/bio';
import s from './bio.module.css';

import { Landscape } from './landscape';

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
        {page.background === 'landscape' && <Landscape className={s.art} />}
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
