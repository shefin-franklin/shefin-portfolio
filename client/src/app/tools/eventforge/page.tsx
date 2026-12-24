import { metadataFor } from '@/features/studio/frame';
import EventForge from '@/features/eventforge/app';
export const generateMetadata = () => metadataFor('eventforge');
export default function Page() {
  return <EventForge />;
}
