import { ToolSurface, ToolHeader } from '@/features/tools/surface';
import { apiOrigin } from '@/lib/api-origin';
import { fetchResponse, readJson } from '@/lib/http';
import type { CertificateRecord } from '#shared/certificates';
import s from '@/features/studio/studio.module.css';

export const metadata = {
  title: 'Certificate verification',
  robots: { index: false, follow: false }
};
async function verify(id: string) {
  if (!/^[a-f0-9-]{36}$/.test(id)) return null;
  try {
    const res = await fetchResponse(apiOrigin + '/api/certificates/verify/' + id, {
      cache: 'no-store'
    });
    if (res.status === 404 || res.status === 400) return null;
    if (res.ok) return await readJson<CertificateRecord>(res);
  } catch {
    return undefined;
  }
}
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const record = await verify((await params).id);
  return (
    <ToolSurface className={s.studio}>
      <ToolHeader
        id='certificates'
        title='Certificate verification'
        subtitle='Check the details of an issued certificate.'
      />
      <div className={s.panel}>
        {record ? (
          <>
            <h2>Active record</h2>
            <p>
              Compare these details with the document. This confirms a record in Certificate Studio.
              The issuer’s identity and achievement are self-reported.
            </p>
            <div>
              Recipient <strong>{record.name}</strong>
            </div>
            <div>
              Achievement <strong>{record.title}</strong>
            </div>
            <div>
              Issuer <strong>{record.issuer}</strong>
            </div>
            <div>
              Issue date <strong>{record.date}</strong>
            </div>
          </>
        ) : (
          <p>
            {record === null
              ? 'No active certificate found. This link is invalid or the batch has been revoked.'
              : 'Verification is temporarily unavailable. Please try again.'}
          </p>
        )}
      </div>
    </ToolSurface>
  );
}
