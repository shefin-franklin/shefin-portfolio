import { discoveryResponse } from '@/features/portfolio/discovery';
import { renderLlms } from '@/features/portfolio/llms';

export const dynamic = 'force-dynamic';

export function GET() {
  return discoveryResponse('text/plain', renderLlms);
}
