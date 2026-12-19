import { redirect } from 'next/navigation';
import { getSite } from '@/features/portfolio/public-site';
import { isQrProject } from '@/features/qr/project';

// Old bookmarks follow the published project, even after a slug edit.
export default async function LegacyProject() {
  const site = await getSite('qr');
  const project = site.projects.find(isQrProject);
  redirect(project ? '/projects/' + project.slug : '/projects');
}
