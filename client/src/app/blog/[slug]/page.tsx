import { details } from '@/features/portfolio/seo/metadata';
import { PortfolioPage } from '@/features/portfolio/portfolio-page';
type Props = { params: Promise<{ slug: string }> };
/** Share the request-scoped public read with the page to avoid a second API call. */
export async function generateMetadata({ params }: Props) {
  return details('blog', (await params).slug);
}
/** Resolve this URL against published entries, including its live subscription. */
export default async function Page({ params }: Props) {
  return <PortfolioPage section='blog' slug={(await params).slug} />;
}
