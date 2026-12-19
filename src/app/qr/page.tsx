import QueryProvider from '@/components/layout/query-provider';
import { Studio } from '@/features/qr/studio';
import { ToolPage, toolMetadata } from '@/features/tools/public-page';

export const generateMetadata = () => toolMetadata('qr');

export default function Generator() {
  return (
    <ToolPage
      tool='qr'
      render={(origin, projectHref) => (
        <QueryProvider>
          <Studio origin={origin} projectHref={projectHref} />
        </QueryProvider>
      )}
    />
  );
}
