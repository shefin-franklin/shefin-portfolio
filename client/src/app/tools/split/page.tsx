import { Frame, metadataFor } from '@/features/studio/frame';
import Editor from '@/features/studio/split';
export const generateMetadata = () => metadataFor('split');
export default function Page() {
  return (
    <Frame id='split'>
      <Editor />
    </Frame>
  );
}
