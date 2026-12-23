import { Frame, metadataFor } from '@/features/studio/frame';
import Editor from '@/features/studio/card';
export const generateMetadata = () => metadataFor('card');
export default function Page() {
  return (
    <Frame id='card'>
      <Editor />
    </Frame>
  );
}
