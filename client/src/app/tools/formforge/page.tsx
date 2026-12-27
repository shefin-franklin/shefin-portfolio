import { metadataFor } from '@/features/studio/frame';
import FormForge from '@/features/formforge/app';
export const generateMetadata = () => metadataFor('formforge');
export default function Page() {
  return <FormForge />;
}
