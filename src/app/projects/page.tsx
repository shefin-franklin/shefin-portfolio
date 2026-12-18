import { details } from '@/features/portfolio/metadata';
import { PortfolioPage } from '../portfolio';
export const generateMetadata = () => details('projects');
/** Render the published projects listing and subscribe to that section only. */
export default function Page() {
  return <PortfolioPage section='projects' />;
}
