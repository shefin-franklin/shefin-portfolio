import { Frame, metadataFor } from '@/features/studio/frame';
import Editor from '@/features/studio/invoice';
export const generateMetadata = () => metadataFor('invoice');
export default function Page() {
  return (
    <Frame id='invoice'>
      <Editor />
    </Frame>
  );
}
