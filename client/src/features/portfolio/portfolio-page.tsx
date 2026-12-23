import { siteOrigin } from '@/lib/site-origin';
import { LivePortfolio } from './live-portfolio';
import { PublishedPage } from './published-page';
import { resolvePage } from './public-site';
import type { Section } from './entries';

/** Resolve visibility on the server so first paint, HTTP 404s and SEO agree. */
export async function PortfolioPage({ section, slug }: { section?: Section; slug?: string }) {
  const [page, origin] = await Promise.all([resolvePage(section, slug), siteOrigin()]);
  if (!page)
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
      key={view + '/' + (slug ?? '') + '/' + page.kind + '/' + page.revision}
      initial={page}
      view={view}
      slug={slug}
      origin={origin}
    />
  );
}
