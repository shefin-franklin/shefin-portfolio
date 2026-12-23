import { Frame, metadataFor } from '@/features/studio/frame';
import Editor from '@/features/studio/pdf';
export const generateMetadata = () => metadataFor('pdf');
export default function Page() {
  return (
    <Frame id='pdf'>
      <Editor />
    </Frame>
  );
}
