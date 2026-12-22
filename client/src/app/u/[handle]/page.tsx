import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { siteOrigin } from '@/lib/site-origin';
import { MaintenanceState } from '@/components/status-states';
import { LivePortfolio } from '@/features/portfolio/live-portfolio';
import { getSite } from '@/features/portfolio/public-site';
import { getBio } from '@/features/bio/public';
import { previewPath } from '@/features/bio/preview-url';
import { Reader } from '@/features/bio/reader';

type Props = { params: Promise<{ handle: string }> };
async function load({ params }: Props) {
  const { handle } = await params;
  const [origin, site] = await Promise.all([siteOrigin(), getSite('bio')]);
  const page = site.maintenance ? null : await getBio(handle);
  // A temporary redirect allows the owner to switch back without a cached loop.
  if (page && page.handle !== handle) redirect('/u/' + page.handle);
  return { page, site, origin, url: origin + '/u/' + handle };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { page, url, origin } = await load(props);
  if (!page) return { robots: { index: false, follow: false } };
  const title = page.name + ' (@' + page.handle + ')';
  const description =
    page.intro ||
    (page.links.length
      ? page.links
          .slice(0, 3)
          .map((link) => link.label)
          .join(' · ')
          .slice(0, 160)
      : 'Public links shared by ' + page.name + '.');
  const images = [
    {
      url: origin + previewPath(page.handle, page.revision),
      type: 'image/png',
      width: 1200,
      height: 630,
      alt: title
    }
  ];
  return {
    title: { absolute: title },
    description,
    authors: [{ name: page.name }],
    keywords: [],
    alternates: { canonical: url },
    robots: { index: page.indexed, follow: false },
    openGraph: {
      title,
      description,
      url,
      images,
      siteName: new URL(origin).hostname,
      type: 'website'
    },
    twitter: { card: 'summary_large_image', title, description, images }
  };
}

export default async function Page(props: Props) {
  const { page, url, site } = await load(props);
  if (!page && !site.maintenance) notFound();
  return (
    <>
      <LivePortfolio revision={site.revision} />
      {page ? (
        <Reader page={page} url={url} />
      ) : (
        <main className='grid min-h-dvh place-items-center'>
          <MaintenanceState />
        </main>
      )}
    </>
  );
}
