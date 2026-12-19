import { card } from '@/features/shortener/share';
import { siteOrigin } from '@/app/site-origin';
import { resolveShortLink } from '@/features/shortener/resolve';
import { ContinueLink } from '@/features/shortener/continue';
import { Showcase } from '@/app/showcase';
import { Icons } from '@/components/icons';
import { shortPath } from '../../../../../server/src/shared/short-links';
import Link from 'next/link';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const origin = await siteOrigin();
  const slug = (await params).slug.toLowerCase();
  const { url, version } = await resolveShortLink(slug, origin, false);
  const robots = { index: false, follow: false };
  if (!url || !version) return { title: 'Link preview', robots };
  const info = card(origin, slug, url, version);
  return {
    title: info.title,
    description: info.description,
    robots,
    openGraph: {
      title: info.title,
      description: info.description,
      url: info.url + '/preview',
      images: [{ url: info.image, width: 1200, height: 630 }]
    }
  };
}
export const dynamic = 'force-dynamic';
export default async function Preview({
  params,
  searchParams
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ start?: string }>;
}) {
  const slug = (await params).slug.toLowerCase();
  const { start } = await searchParams;
  const { url, status, version, redirect } = await resolveShortLink(
    slug,
    await siteOrigin(),
    false
  );
  const title = url
    ? new URL(url).hostname
    : status === 423
      ? 'Link paused'
      : status === 410
        ? 'Link expired or removed'
        : status === 404
          ? 'Link not found'
          : 'Link temporarily unavailable';
  return (
    <Showcase auth>
      <main className='mx-auto grid min-h-[calc(100dvh-8rem)] max-w-lg content-center p-4 wrap-anywhere'>
        <div className='grid gap-5 rounded-2xl border border-[var(--line)] bg-[var(--panel)] p-6 sm:p-8'>
          <Icons.link size={30} />
          <div className='text-muted-foreground text-sm'>URL shortener / {slug}</div>
          <h1 className='text-3xl font-medium tracking-tight'>{title}</h1>
          {url ? (
            <>
              <p dir='ltr' className='select-text'>
                {url}
              </p>
              <p className='text-muted-foreground text-sm'>
                Check this address before opening it. Only the redirect counts as a click.
              </p>
              {start && start !== String(version) && (
                <p role='alert'>This link changed. Check the new destination before continuing.</p>
              )}
              <ContinueLink
                key={slug + ':' + version + ':' + start}
                href={shortPath + '/' + slug + '?reviewed=' + version}
                automatic={redirect === 'countdown' && start === String(version)}
              />
            </>
          ) : (
            <p className='text-muted-foreground'>
              {status >= 500
                ? 'Try again later.'
                : 'Ask the person who shared this link for an updated address.'}
            </p>
          )}
          <Link href={shortPath} className='text-sm underline underline-offset-4'>
            Create a short link
          </Link>
        </div>
      </main>
    </Showcase>
  );
}
