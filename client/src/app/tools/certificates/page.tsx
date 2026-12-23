import { Frame, metadataFor } from '@/features/studio/frame';
import Editor from '@/features/studio/certificates';
export const generateMetadata = () => metadataFor('certificates');
export default function Page() {
  return (
    <Frame id='certificates'>
      <Editor />
    </Frame>
  );
}
