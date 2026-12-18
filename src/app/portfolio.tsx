import { siteOrigin } from './site-origin';
import { publicPage } from '../../server/src/shared/public-page';
import { LivePortfolio } from '@/features/portfolio/live-portfolio';
import { PublishedPage } from '@/features/portfolio/published-page';
import { offline, resolvePage } from '@/features/portfolio/public-site';
import type { Section } from '@/features/portfolio/entries';

/** Resolve visibility on the server so first paint, HTTP 404s and SEO agree. */
export async function PortfolioPage({ section, slug }: { section?: Section; slug?: string }) {
  const [{ site }, origin] = await Promise.all([resolvePage(section, slug), siteOrigin()]);
  if (site === offline)
    return (
      <main className='flex min-h-dvh items-center justify-center p-6'>
        <LivePortfolio revision={null} />
        <section className='max-w-md space-y-4 text-center' role='status'>
          <h1 className='text-2xl font-semibold'>Temporarily unavailable</h1>
          <p className='text-muted-foreground'>
            We couldn’t load the portfolio. Reconnecting automatically…
          </p>
        </section>
      </main>
    );
  const view = section ?? 'home';
  return (
    <PublishedPage
      key={view + '/' + (slug ?? '') + '/' + site.revision}
      initial={publicPage(site, view, slug, site.pageModified)}
      view={view}
      slug={slug}
      origin={origin}
    />
  );
}
