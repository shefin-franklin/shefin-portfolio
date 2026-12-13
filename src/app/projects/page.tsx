import { Collection, details } from '../portfolio';
export const generateMetadata = () => details('projects');
export default function Page() {
  return <Collection section='projects' />;
}
