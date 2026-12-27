import { Frame, metadataFor } from '@/features/studio/frame';
import Editor from '@/features/studio/study';
export const generateMetadata = () => metadataFor('study');
export default function Page() {
  return (
    <Frame id='study'>
      <Editor />
    </Frame>
  );
}
