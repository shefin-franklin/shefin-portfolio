import { Frame, metadataFor } from '@/features/studio/frame';
import Editor from '@/features/studio/csv';
export const generateMetadata = () => metadataFor('csv');
export default function Page() {
  return (
    <Frame id='csv'>
      <Editor />
    </Frame>
  );
}
