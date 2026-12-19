import QueryProvider from '@/components/layout/query-provider';
import { Studio } from '@/features/qr/studio';
import { QrPage, qrMetadata } from '@/features/qr/public-page';

export const generateMetadata = qrMetadata;

export default function Generator() {
  return (
    <QrPage
      render={(origin, projectHref) => (
        <QueryProvider>
          <Studio origin={origin} projectHref={projectHref} />
        </QueryProvider>
      )}
    />
  );
}
