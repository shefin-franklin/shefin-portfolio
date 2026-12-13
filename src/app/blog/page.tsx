import { Collection, details } from '../portfolio';
export const generateMetadata = () => details('blog');
export default function Page() {
  return <Collection section='blog' />;
}
