import { tools } from '@/features/studio/catalog';
import { gradeProject } from '#shared/grade-project';
import { bioProject } from '#shared/bio-project';
import { shortenerProject } from '#shared/shortener-project';
import { qrProject } from '#shared/qr-project';
import { discoveryResponse, xml } from '@/features/portfolio/seo/discovery';
import { pagePreviews } from '@/features/portfolio/seo/previews';

export const dynamic = 'force-dynamic';

/** Match each canonical URL with the image used in its social preview. */
function imagePath(path: string) {
  if (path === gradeProject.app) return gradeProject.image;
  if (path === bioProject.app) return bioProject.image;
  if (path === shortenerProject.app) return shortenerProject.image;
  if (path === qrProject.app) return qrProject.image;
  if (path === '/') return pagePreviews.home.wide;
  if (path === '/blog') return pagePreviews.blog.wide;
  if (path === '/projects') return pagePreviews.projects.wide;
  return '/share' + path;
}

/** Omit unknown modification times instead of dating every page on each crawl. */
export function GET() {
  return discoveryResponse('application/xml', (origin, { pages }) =>
    [
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
      ...[
        ...pages,
        { path: gradeProject.app, modified: undefined },
        { path: bioProject.app, modified: undefined },
        { path: shortenerProject.app, modified: undefined },
        { path: qrProject.app, modified: undefined }
      ].map(({ path, modified }) =>
        [
          '<url><loc>' + xml(origin + path) + '</loc>',
          modified ? '<lastmod>' + modified + '</lastmod>' : '',
          '<image:image><image:loc>' +
            xml(origin + imagePath(path)) +
            '</image:loc></image:image></url>'
        ].join('')
      ),
      ...['/tools', ...tools.map((id) => '/tools/' + id)].map(
        (path) => '<url><loc>' + xml(origin + path) + '</loc></url>'
      ),
      '</urlset>'
    ].join('\n')
  );
}
