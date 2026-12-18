'use client';
import { useFragment } from '@/features/qr/fragment';
import { LinkList } from '@/features/qr/link-list';

export default function LegacyLinks() {
  const hash = useFragment();
  return hash === null ? null : <LinkList token={hash} key={hash} />;
}
