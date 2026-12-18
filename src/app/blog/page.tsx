import { details } from '@/features/portfolio/metadata';
import { PortfolioPage } from '../portfolio';
export const generateMetadata = () => details('blog');
/** Render the published blog listing and subscribe to that section only. */
export default function Page() {
  return <PortfolioPage section='blog' />;
}
