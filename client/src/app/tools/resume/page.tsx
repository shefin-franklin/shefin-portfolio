import { metadataFor } from '@/features/studio/frame';
import ResumeForge from '@/features/resume/editor';
export const generateMetadata = () => metadataFor('resume');
export default function Page() {
  return <ResumeForge />;
}
