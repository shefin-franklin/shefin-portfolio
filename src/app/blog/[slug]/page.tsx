import { details } from '@/features/portfolio/metadata';
import { Collection } from '../../portfolio';
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  return details('blog', (await params).slug);
}
export default async function Page({ params }: Props) {
  return <Collection section='blog' slug={(await params).slug} />;
}
