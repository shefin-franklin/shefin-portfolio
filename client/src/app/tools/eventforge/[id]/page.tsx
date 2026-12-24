import { notFound } from 'next/navigation';
import { z } from 'zod';
import EventForge from '@/features/eventforge/app';
export const metadata = {
  title: 'Event details · EventForge',
  robots: { index: false, follow: false }
};
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  return <EventForge id={id} />;
}
