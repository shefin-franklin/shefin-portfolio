import ApplicationPhoto from '@/features/image-studio/application-photo';
import { Frame, metadataFor } from '@/features/studio/frame';
import ImageStudio from '@/features/image-studio/editor';

export const generateMetadata = () => metadataFor('image');
export default async function Page({
  searchParams
}: {
  searchParams: Promise<{ mode?: string | string[] }>;
}) {
  if ((await searchParams).mode === 'photo')
    return (
      <Frame id='image' subtitle='Passport photos and signatures'>
        <ApplicationPhoto />
      </Frame>
    );
  return <ImageStudio />;
}
