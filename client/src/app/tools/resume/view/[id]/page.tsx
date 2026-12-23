import { notFound } from 'next/navigation';
import { apiOrigin } from '@/lib/api-origin';
import { fetchResponse, readJson } from '@/lib/http';
import { resumeSchema } from '#shared/resume';
import { PublicResume } from '@/features/resume/document';
export const metadata = { title: 'Shared resume', robots: { index: false, follow: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const res = await fetchResponse(apiOrigin + '/api/resumes/view/' + id, { cache: 'no-store' });
  if (res.status === 404 || res.status === 400) notFound();
  if (!res.ok) throw Error('Unable to load this resume.');
  return <PublicResume doc={resumeSchema.parse(await readJson(res))} />;
}
