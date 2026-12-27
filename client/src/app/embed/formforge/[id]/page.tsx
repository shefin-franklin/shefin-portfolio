import { notFound } from 'next/navigation';
import { z } from 'zod';
import { PublicPage } from '@/features/formforge/respond';
export const metadata = { title: 'FormForge', robots: { index: false, follow: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  return <PublicPage id={id} />;
}
