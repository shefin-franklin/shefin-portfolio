import { discoveryResponse } from '@/features/portfolio/seo/discovery';
import { renderLlms } from '@/features/portfolio/seo/llms';

export const dynamic = 'force-dynamic';

export function GET() {
  return discoveryResponse('text/plain', renderLlms);
}
