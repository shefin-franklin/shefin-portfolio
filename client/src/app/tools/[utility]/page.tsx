import { notFound } from 'next/navigation';
import { Frame, metadataFor } from '@/features/studio/frame';
import { isUtility } from '@/features/lab/registry';
import Editor from '@/features/lab/editor';

type Props = { params: Promise<{ utility: string }> };
async function resolveTool({ params }: Props) {
  const { utility } = await params;
  if (!isUtility(utility)) notFound();
  return utility;
}
export async function generateMetadata(props: Props) {
  return metadataFor(await resolveTool(props));
}
export default async function Page(props: Props) {
  const id = await resolveTool(props);
  return (
    <Frame id={id}>
      <Editor key={id} id={id} />
    </Frame>
  );
}
