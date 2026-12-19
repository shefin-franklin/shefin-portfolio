import type { Metadata } from 'next';
import { Showcase } from '@/app/showcase';
import { siteOrigin } from '@/app/site-origin';
import { getSite, offline } from '@/features/portfolio/public-site';
import { LivePortfolio } from '@/features/portfolio/live-portfolio';
import { MaintenanceState } from '@/components/status-states';
import { qrProject, isQrProject } from './project';

function describe(origin: string, name: string) {
  return {
    url: origin + qrProject.app,
    title: 'Free QR Code Generator with Logo | ' + name,
    description:
      'Create free QR codes for links, text, contacts and Wi-Fi. Check scans and download a PNG. Sign in for logos, SVG, private links and scan limits.',
    image: origin + qrProject.image
  };
}
export async function qrMetadata(): Promise<Metadata> {
  const [site, origin] = await Promise.all([getSite('qr'), siteOrigin()]);
  const { title, description, url, image } = describe(origin, site.name);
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

export async function QrPage({
  render
}: {
  render: (origin: string, projectHref?: string) => React.ReactNode;
}) {
  const [site, origin] = await Promise.all([getSite('qr'), siteOrigin()]);
  const { title, description, url, image } = describe(origin, site.name);
  const appUrl = origin + qrProject.app;
  const project = site.projects.find(isQrProject);
  const projectHref = project ? '/projects/' + project.slug : undefined;
  const author = {
    '@type': 'Person',
    '@id': origin + '/#author',
    name: site.name,
    url: origin + '/'
  };
  const breadcrumbs = [
    [site.name, origin + '/'],
    ['Projects', origin + '/projects'],
    ...(project ? [[project.title, origin + projectHref]] : [])
  ];
  breadcrumbs.push(['Generator', appUrl]);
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
          {render(origin, projectHref)}
        </Showcase>
      )}
    </>
  );
}
