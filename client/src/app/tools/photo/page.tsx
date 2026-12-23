import { Frame, metadataFor } from '@/features/studio/frame';
import Editor from '@/features/studio/photo';
export const generateMetadata = () => metadataFor('photo');
export default function Page() {
  return (
    <Frame id='photo'>
      <Editor />
    </Frame>
  );
}
