import { Frame, metadataFor } from '@/features/studio/frame';
import Editor from '@/features/studio/attendance';
export const generateMetadata = () => metadataFor('attendance');
export default function Page() {
  return (
    <Frame id='attendance'>
      <Editor />
    </Frame>
  );
}
