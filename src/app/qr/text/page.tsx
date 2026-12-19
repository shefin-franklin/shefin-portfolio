'use client';
import { Message } from '@/features/qr/message';
import { useFragment } from '@/features/qr/fragment';
import { readText } from '@/features/qr/payload';

export default function TextPage() {
  const hash = useFragment();
  if (hash === null) return null;
  let text;
  try {
    text = readText(hash);
  } catch {
    return (
      <main className='p-8 text-center'>Invalid text code. Scan the original code again.</main>
    );
  }
  return <Message key={hash} text={text} />;
}
