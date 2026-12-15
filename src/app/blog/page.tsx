import { details } from '@/features/portfolio/metadata';
import { Collection } from '../portfolio';
export const generateMetadata = () => details('blog');
export default function Page() {
  return <Collection section='blog' />;
}
