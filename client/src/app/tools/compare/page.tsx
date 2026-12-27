import { Frame, metadataFor } from '@/features/studio/frame';
import Editor from '@/features/studio/compare';
export const generateMetadata = () => metadataFor('compare');
export default function Page() {
  return (
    <Frame id='compare'>
      <Editor />
    </Frame>
  );
}
