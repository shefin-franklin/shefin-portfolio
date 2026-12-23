import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Icons } from '@/components/icons';
import { fetchResponse, readJson, responseError, requestMessage } from '@/lib/http';
import { resumeIssue, type Publication, type Resume } from '#shared/resume';
import { useToolMember } from '../tools/member';
import { download, toBlob } from '../studio/files';
import { qr } from '../studio/qr';
import s from './resume.module.css';

async function request(
  id: string,
  signal?: AbortSignal,
  body?: { resume?: Resume; revision: string | null }
) {
  const res = await fetchResponse('/api/resumes/mine?member=' + id, {
    cache: 'no-store',
    signal,
    ...(body && {
      method: body.resume ? 'PUT' : 'DELETE',
      body: JSON.stringify({ ...body, member: id }),
      headers: { 'Content-Type': 'application/json' }
    })
  });
  if (!res.ok) throw await responseError(res);
  return res.status === 204 ? null : readJson<Publication | null>(res);
}
export function Share({ doc, restore }: { doc: Resume; restore: (doc: Resume) => void }) {
  const { member, failed, refresh } = useToolMember('mirror');
  if (failed) return <button onClick={() => void refresh()}>Retry sign-in check</button>;
  if (member === undefined) return <p>Checking account…</p>;
  if (!member)
    return (
      <div className={s.stack}>
        <h2>Share your resume</h2>
        <p>
          Sign in to publish a snapshot with a shareable link and QR code. Editing and PDF downloads
          are available without an account.
        </p>
        <Link className={s.link} href='/auth/sign-in?next=/tools/resume'>
          Sign in to publish →
        </Link>
      </div>
    );
  return <Publish key={member.id} id={member.id} name={member.name} doc={doc} restore={restore} />;
}
function Publish({
  id,
  name,
  doc,
  restore
}: {
  id: string;
  name: string;
  doc: Resume;
  restore: (doc: Resume) => void;
}) {
  const client = useQueryClient();
  const key = ['resume', id];
  const published = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => request(id, signal),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false
  });
  const current = published.data;
  const [busy, setBusy] = useState(false),
    [message, say] = useState(''),
    [accepted, agree] = useState<Resume>();
  const consent = accepted === doc;
  if (published.isError)
    return (
      <button onClick={() => void published.refetch()}>
        Could not load sharing settings. Retry
      </button>
    );
  if (current === undefined) return <p>Checking published resume…</p>;
  const url = current ? window.location.origin + '/tools/resume/view/' + current.id : '';
  const issue = resumeIssue(doc);
  async function change(remove: boolean) {
    if (
      remove &&
      !window.confirm('Revoke this link and its QR code? Downloaded copies will remain.')
    )
      return;
    setBusy(true);
    say('');
    try {
      const next = await request(id, undefined, {
        revision: current?.revision ?? null,
        ...(!remove && { resume: doc })
      });
      client.setQueryData(key, next);
      say(
        remove ? 'Link revoked.' : 'Published. Future edits stay local until you update this link.'
      );
    } catch (e) {
      say(requestMessage(e, 'Unable to change the published resume.'));
      void published.refetch();
    } finally {
      agree(undefined);
      setBusy(false);
    }
  }
  async function saveQr() {
    try {
      download('resume-qr.png', await toBlob(qr(url, 900)));
    } catch {
      say('Unable to save QR code. Copy the link instead.');
    }
  }
  return (
    <div className={s.stack}>
      <h2>{current ? 'Manage shared resume' : 'Publish a snapshot'}</h2>
      <p>
        Signed in as {name}. You can have one public resume. Only this snapshot is shared. Your
        draft and job description stay here.
      </p>
      {current && (
        <div className={s.block}>
          <strong>
            {current.resume.name} · {new Date(current.updated).toLocaleDateString()}
          </strong>
          <a className={s.link} target='_blank' rel='noreferrer' href={url}>
            {url}
          </a>
          <div className={s.buttons}>
            <button
              onClick={() =>
                void Promise.resolve()
                  .then(() => navigator.clipboard.writeText(url))
                  .then(
                    () => say('Link copied.'),
                    () => say('Select the link above to copy it.')
                  )
              }
            >
              <Icons.copy size={16} />
              Copy link
            </button>
            <button onClick={saveQr}>
              <Icons.qrCode size={16} />
              Save QR
            </button>
            <button disabled={busy} onClick={() => restore(current.resume)}>
              Load published copy
            </button>
            <button className={s.danger} disabled={busy} onClick={() => void change(true)}>
              Revoke link
            </button>
          </div>
        </div>
      )}
      <label className={s.check}>
        <input
          type='checkbox'
          checked={consent}
          onChange={(e) => agree(e.target.checked ? doc : undefined)}
        />
        I agree to publish all resume details, including my contact information and any photo.
        Anyone with the link can read, download and forward them.
      </label>
      {issue && <small>{issue}</small>}
      <button
        disabled={!!issue || busy || !consent}
        className={s.primary}
        onClick={() => void change(false)}
      >
        {busy ? 'Saving…' : current ? 'Update published resume' : 'Publish resume'}
      </button>
      <p role='status'>{message}</p>
    </div>
  );
}
