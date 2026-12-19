import QueryProvider from '@/components/layout/query-provider';
import { ToolPage, toolMetadata } from '@/features/tools/public-page';
import { Shortener } from '@/features/shortener/editor';

export const generateMetadata = () => toolMetadata('shortener');
export default function Page() {
  return (
    <ToolPage
      tool='shortener'
      render={(origin, projectHref) => (
        <QueryProvider>
          <Shortener origin={origin} projectHref={projectHref} />
        </QueryProvider>
      )}
    />
  );
}
