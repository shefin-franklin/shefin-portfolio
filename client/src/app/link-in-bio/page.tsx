import QueryProvider from '@/components/layout/query-provider';
import { ToolPage, toolMetadata } from '@/features/tools/public-page';
import { BioBuilder } from '@/features/bio/builder';

export const generateMetadata = () => toolMetadata('bio');
export default function Page() {
  return (
    <ToolPage
      tool='bio'
      render={(origin, projectHref) => (
        <QueryProvider>
          <BioBuilder origin={origin} projectHref={projectHref} />
        </QueryProvider>
      )}
    />
  );
}
