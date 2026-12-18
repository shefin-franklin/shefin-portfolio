import { Studio } from '@/features/qr/studio';
import { QrPage, qrMetadata } from '@/features/qr/public-page';

export const generateMetadata = () => qrMetadata('app');

export default function Generator() {
  return <QrPage view='app' render={(origin) => <Studio origin={origin} />} />;
}
