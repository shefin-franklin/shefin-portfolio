import { Frame, metadataFor } from '@/features/studio/frame';
import Editor from '@/features/studio/contrast';
export const generateMetadata = () => metadataFor('contrast');
export default function Page() {
  return (
    <Frame id='contrast'>
      <Editor />
    </Frame>
  );
}
