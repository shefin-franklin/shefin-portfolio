import { details } from '@/features/portfolio/metadata';
import { Collection } from '../../portfolio';
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  return details('projects', (await params).slug);
}
export default async function Page({ params }: Props) {
  return <Collection section='projects' slug={(await params).slug} />;
}
