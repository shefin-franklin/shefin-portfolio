import { details } from '@/features/portfolio/seo/metadata';
import { PortfolioPage } from '@/features/portfolio/portfolio-page';
export const generateMetadata = () => details('projects');
/** Render the published projects listing and subscribe to that section only. */
export default function Page() {
  return <PortfolioPage section='projects' />;
}
