import type { Metadata } from 'next';
import { Showcase } from '@/app/showcase';
import { siteOrigin } from '@/app/site-origin';
import { getSite, offline } from '@/features/portfolio/public-site';
import { LivePortfolio } from '@/features/portfolio/live-portfolio';
import { MaintenanceState } from '@/components/status-states';
import { qrProject } from './project';

type View = 'app' | 'project';

function describe(view: View, origin: string, name: string) {
  const app = view === 'app';
  return {
    url: origin + (app ? qrProject.app : qrProject.href),
    title: app
      ? 'Free QR Code Generator with Logo | ' + name
      : 'QR Code Generator Project | ' + name,
    description: app
      ? 'Create free QR codes for links, text, contacts and Wi-Fi. Check scans and download a PNG. Sign in for logos, SVG, private links and scan limits.'
      : 'Explore how ' +
        name +
        ' built a browser-based QR code generator with logo support, password-protected links and live scan checks.',
    image: origin + qrProject.image
  };
}

export async function qrMetadata(view: View): Promise<Metadata> {
  const [site, origin] = await Promise.all([getSite(), siteOrigin()]);
  const { title, description, url, image } = describe(view, origin, site.name);
  const images = [
    {
      url: image,
      width: 1200,
      height: 630,
      alt: 'QR code generator with design controls and a live preview'
    }
  ];
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    authors: [{ name: site.name, url: origin }],
    robots: {
      index: true,
      follow: true,
      nosnippet: site.maintenance || undefined,
      googleBot: { 'max-image-preview': 'large' }
    },
    openGraph: { title, description, url, type: 'website', siteName: site.name, images },
    twitter: { card: 'summary_large_image', title, description, images }
  };
}

/** Both public pages describe the same application, with separate canonical URLs. */
export async function QrPage({
  view,
  render
}: {
  view: View;
  render: (origin: string, name: string) => React.ReactNode;
}) {
  const [site, origin] = await Promise.all([getSite(), siteOrigin()]);
  const { title, description, url, image } = describe(view, origin, site.name);
  const appUrl = origin + qrProject.app;
  const detailUrl = origin + qrProject.href;
  const author = {
    '@type': 'Person',
    '@id': origin + '/#author',
    name: site.name,
    url: origin + '/'
  };
  const breadcrumbs = [
    [site.name, origin + '/'],
    ['Projects', origin + '/projects'],
    [qrProject.title, detailUrl]
  ];
  if (view === 'app') breadcrumbs.push(['Generator', appUrl]);
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': url + '#page',
        url,
        name: title,
        description,
        author,
        image,
        inLanguage: 'en',
        mainEntity: { '@id': appUrl + '#app' },
        breadcrumb: { '@id': url + '#breadcrumbs' }
      },
      {
        '@type': 'WebApplication',
        '@id': appUrl + '#app',
        url: appUrl,
        name: qrProject.title,
        description: qrProject.summary,
        author,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any',
        browserRequirements: 'Requires JavaScript',
        screenshot: image,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        featureList: [
          'Custom QR codes with logos',
          'PNG and SVG downloads',
          'Live scan checks',
          'Password protection for all QR types',
          'Multi-link lists with HTTPS destinations',
          'Scan limits, expiration dates and revocation',
          'Personal QR library with pause, resume and open counts'
        ]
      },
      {
        '@type': 'BreadcrumbList',
        '@id': url + '#breadcrumbs',
        itemListElement: breadcrumbs.map(([name, item], index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name,
          item
        }))
      }
    ]
  };
  return (
    <>
      {site !== offline && <LivePortfolio revision={site.revision} />}
      {site.maintenance ? (
        <main className='grid min-h-dvh place-items-center'>
          <MaintenanceState />
        </main>
      ) : (
        <Showcase github={site.github} name={site.name}>
          <script
            type='application/ld+json'
            dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
          />
          {render(origin, site.name)}
        </Showcase>
      )}
    </>
  );
}
