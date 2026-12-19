import { siteOrigin } from '@/app/site-origin';
import { resolveShortLink } from '@/features/shortener/resolve';
import { buttonVariants } from '@/components/ui/button';
import { Icons } from '@/components/icons';
import { shortPath } from '../../../../../server/src/shared/short-links';
import Link from 'next/link';

export const metadata = { title: 'Link preview', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';
export default async function Preview({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug.toLowerCase();
  const { url, status, version } = await resolveShortLink(slug, await siteOrigin(), false);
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
    <main className='mx-auto grid min-h-dvh max-w-lg content-center gap-5 p-6 wrap-anywhere'>
      <Icons.link size={30} />
      <div className='text-muted-foreground text-sm'>URL shortener / {slug}</div>
      <h1 className='text-3xl font-medium tracking-tight'>{title}</h1>
      {url ? (
        <>
          <p dir='ltr' className='select-text'>
            {url}
          </p>
          <p className='text-muted-foreground text-sm'>
            Check this address before continuing. Continuing counts as a click. If the link changes,
            you’ll see the new address first.
          </p>
          <a
            className={buttonVariants({ size: 'lg' })}
            href={shortPath + '/' + slug + '?reviewed=' + version}
            rel='noreferrer nofollow ugc'
          >
            Continue <Icons.externalLink />
          </a>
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
    </main>
  );
}
