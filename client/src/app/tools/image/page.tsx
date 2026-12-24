import { metadataFor } from '@/features/studio/frame';
import ImageStudio from '@/features/image-studio/editor';

export const generateMetadata = () => metadataFor('image');
export default function Page() {
  return <ImageStudio />;
}
