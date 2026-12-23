import { ToolPage, toolMetadata } from '@/features/tools/public-page';
import { GradeScope } from '@/features/gradescope/calculator';

export const generateMetadata = () => toolMetadata('gradescope');

export default function Page() {
  return (
    <ToolPage
      tool='gradescope'
      render={(_, projectHref) => <GradeScope projectHref={projectHref} />}
    />
  );
}
