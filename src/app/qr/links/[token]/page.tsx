import { LinkList } from '@/features/qr/link-list';

export default async function ScannedList({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // A percent-encoded hash in the path must not select the legacy reader.
  return <LinkList key={token} token={token.startsWith('#') ? '' : token} />;
}
