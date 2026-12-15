import { details } from '@/features/portfolio/metadata';
import { Collection } from '../portfolio';
export const generateMetadata = () => details('projects');
export default function Page() {
  return <Collection section='projects' />;
}
