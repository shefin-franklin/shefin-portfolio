import { ScanPage } from '@/features/qr/scan-page';

export const metadata = {
  title: 'Open QR code',
  description: 'Open shared QR content securely.',
  robots: { index: false, follow: false }
};

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <ScanPage key={token} token={token} />;
}
