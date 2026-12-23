import { isGradeProject, gradeProject } from '#shared/grade-project';
import { bioProject, isBioProject } from '#shared/bio-project';
import type { Metadata } from 'next';
import { Showcase } from '@/components/showcase/showcase';
import { siteOrigin } from '@/lib/site-origin';
import { getSite, offline } from '@/features/portfolio/public-site';
import { LivePortfolio } from '@/features/portfolio/live-portfolio';
import { MaintenanceState } from '@/components/status-states';
import { qrProject, isQrProject } from '#shared/qr-project';
import { shortenerProject, isShortener } from '#shared/shortener-project';
type Tool = 'gradescope' | 'bio' | 'qr' | 'shortener';
const configs = {
  gradescope: gradeProject,
  bio: bioProject,
  qr: qrProject,
  shortener: shortenerProject
};

function describe(origin: string, name: string, tool: Tool) {
  if (tool === 'gradescope')
    return {
      url: origin + gradeProject.app,
      title: 'GradeScope – KTU B.Tech SGPA & CGPA Calculator | ' + name,
      description: gradeProject.summary,
      image: origin + gradeProject.image
    };
  if (tool === 'bio')
    return {
      url: origin + bioProject.app,
      title: 'Link in bio builder | ' + name,
      description: bioProject.summary,
      image: origin + bioProject.image
    };
  if (tool === 'shortener')
    return {
      url: origin + shortenerProject.app,
      title: 'Free URL Shortener with Custom Links | ' + name,
      description:
        'Shorten a web address and download a QR code. Sign in for custom slugs, editable destinations, expiration dates, click limits and a personal link library.',
      image: origin + shortenerProject.image
    };
  return {
    url: origin + qrProject.app,
    title: 'Free QR Code Generator with Logo | ' + name,
    description:
      'Create free QR codes for links, text, contacts and Wi-Fi. Check scans and download a PNG. Sign in for logos, SVG, private links and scan limits.',
    image: origin + qrProject.image
  };
}
export async function toolMetadata(tool: Tool): Promise<Metadata> {
  const [site, origin] = await Promise.all([getSite(tool), siteOrigin()]);
  const { title, description, url, image } = describe(origin, site.name, tool);
  const images = [
    {
      url: image,
      width: 1200,
      height: 630,
      alt: configs[tool].title + ' with a live preview'
    }
  ];
  return {
    metadataBase: new URL(origin),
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

export async function ToolPage({
  tool,
  render
}: {
  tool: Tool;
  render: (origin: string, projectHref?: string) => React.ReactNode;
}) {
  const [site, origin] = await Promise.all([getSite(tool), siteOrigin()]);
  const { title, description, url, image } = describe(origin, site.name, tool);
  const config = configs[tool];
  const appUrl = origin + config.app;
  const project = site.projects.find(
    tool === 'gradescope'
      ? isGradeProject
      : tool === 'bio'
        ? isBioProject
        : tool === 'qr'
          ? isQrProject
          : isShortener
  );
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
  breadcrumbs.push([
    tool === 'gradescope'
      ? gradeProject.title
      : tool === 'bio'
        ? 'Builder'
        : tool === 'qr'
          ? 'Generator'
          : 'Shortener',
    appUrl
  ]);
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
        name: config.title,
        description: config.summary,
        author,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any',
        browserRequirements: 'Requires JavaScript',
        screenshot: image,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        featureList:
          tool === 'gradescope'
            ? ['SGPA', 'CGPA', 'Target grade planning', 'Semester history']
            : tool === 'bio'
              ? ['Live preview', 'Scheduled links', 'QR downloads', 'Page views and clicks']
              : tool === 'shortener'
                ? [
                    'Custom slugs',
                    'Link previews',
                    'Click limits and expiry',
                    'Destination editing',
                    'QR downloads',
                    'Aggregate click counts'
                  ]
                : [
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
      <LivePortfolio revision={site === offline ? null : site.revision} />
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
