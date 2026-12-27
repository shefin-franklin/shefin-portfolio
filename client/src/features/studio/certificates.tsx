'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { CertificateBatch } from '#shared/certificates';
import { fetchResponse, readJson, responseError } from '@/lib/http';
import QueryProvider from '@/components/layout/query-provider';
import { useToolMember } from '@/features/tools/member';
import { Field, useTask } from './ui';
import { parseRoster } from './roster';
import { paint, exportBatch, exportCertificates } from './certificate-pdf';
import { download } from './files';
import s from './studio.module.css';

async function request(path: string, body?: object, signal?: AbortSignal) {
  const res = await fetchResponse('/api/certificates/' + path, {
    cache: 'no-store',
    signal,
    ...(body && {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body)
    })
  });
  if (!res.ok) throw await responseError(res);
  return res;
}
export default function Certificates() {
  return (
    <QueryProvider>
      <Editor />
    </QueryProvider>
  );
}
function Editor() {
  const { member, failed, refresh } = useToolMember('mirror');
  const [issuer, setIssuer] = useState(''),
    [title, setTitle] = useState(''),
    [date, setDate] = useState('');
  const [names, setNames] = useState<string[]>([]),
    [index, setIndex] = useState(0);
  const unique = names.filter(
    (name, i) => names.findIndex((other) => other.toLowerCase() === name.toLowerCase()) === i
  );
  const [approval, approve] = useState('');
  const scope = JSON.stringify([member?.id, issuer, title, date, names]);
  const consent = !!member && approval === scope;
  const setConsent = (ok: boolean) => approve(ok ? scope : '');
  const ref = useRef<HTMLCanvasElement>(null);
  const { busy, status, run } = useTask();
  const history = useQuery({
    queryKey: ['certificate-batches', member?.id],
    enabled: !!member,
    gcTime: 0,
    staleTime: 0,
    retry: false,
    queryFn: async ({ signal }) =>
      readJson<CertificateBatch[]>(await request('mine?member=' + member!.id, undefined, signal))
  });
  useEffect(() => {
    paint(ref.current!, { title, issuer, date, name: names[index] });
  }, [title, issuer, date, names, index]);
  async function load(file: File) {
    setNames([]);
    setIndex(0);
    setConsent(false);
    if (file.size > 256 * 1024) throw Error('Choose a CSV smaller than 256 KB.');
    setNames(parseRoster(await file.text()));
  }
  async function issue() {
    if (!member || !consent || !names.length)
      throw Error('Sign in and check your roster before issuing.');
    try {
      const batch = await readJson<CertificateBatch>(
        await request('issue', { issuer, title, date, names, member: member.id })
      );
      setConsent(false);
      try {
        await exportBatch(batch);
      } catch {
        throw Error(
          'Certificates issued, but the ZIP could not be created. Download it from your batch history to avoid issuing duplicates.'
        );
      }
      return 'Batch issued. Keep the ZIP private and share each PDF with its recipient.';
    } finally {
      void history.refetch();
    }
  }
  async function revoke(batch: CertificateBatch) {
    if (
      !member ||
      !window.confirm(
        'Revoke all ' +
          batch.recipients.length +
          ' certificates in this batch? Their verification links will stop working permanently.'
      )
    )
      return;
    await request('revoke', { batch: batch['_id'], member: member.id });
    await history.refetch();
    return 'Batch revoked.';
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void run(issue);
      }}
    >
      <fieldset className={s.grid} disabled={busy}>
        <div className={s.panel}>
          <h2>Certificate details</h2>
          <Field
            pattern='.*\S.*'
            label='Issuing organisation'
            value={issuer}
            onValue={setIssuer}
            maxLength={90}
            required
          />
          <Field
            pattern='.*\S.*'
            label='Achievement or course'
            value={title}
            onValue={setTitle}
            maxLength={90}
            required
          />
          <Field label='Issue date' type='date' value={date} onValue={setDate} required />
          <hr />
          <label>
            Recipient CSV
            <input
              type='file'
              accept='.csv,text/csv'
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void run(() => load(file));
              }}
            />
          </label>
          <p>Include a name column and up to 50 recipients. Only names are read from the CSV.</p>
          <button
            type='button'
            onClick={() =>
              download(
                'sample.csv',
                new Blob(['name\r\nAsha Roy\r\nSam Mathew\r\n'], { type: 'text/csv' })
              )
            }
          >
            Download sample CSV
          </button>
          {unique.length < names.length && (
            <div className={s.stack}>
              <p role='status'>
                {names.length - unique.length} repeated names. Keep them if they belong to different
                people.
              </p>
              <button
                type='button'
                onClick={() => {
                  setNames(unique);
                  setIndex(0);
                  setConsent(false);
                }}
              >
                Keep first occurrence of each name
              </button>
            </div>
          )}
          {names.length > 0 && (
            <label>
              Preview recipient · {names.length} total
              <select value={index} onChange={(e) => setIndex(+e.target.value)}>
                {names.map((name, i) => (
                  <option key={i} value={i}>
                    {i + 1}. {name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <div className={s.stack}>
          <div className={s.panel}>
            <h2>Preview</h2>
            <div className={s.preview}>
              <canvas width={1800} height={1273} ref={ref} aria-label='Draft certificate' />
            </div>
            <p>
              Issuing saves each name and the certificate details on the server. Anyone with a
              recipient’s unique link or QR code can view their record until you revoke the batch or
              delete your account.
            </p>
            {failed ? (
              <button type='button' onClick={() => void refresh()}>
                Retry account check
              </button>
            ) : member ? (
              <>
                <label className={s.check}>
                  <input
                    type='checkbox'
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    required
                  />
                  I have permission to issue these certificates and share the listed details.
                </label>
                <button className={s.primary} disabled={!names.length || !consent}>
                  Issue and download ZIP
                </button>
              </>
            ) : member === null ? (
              <Link href='/auth/sign-in?next=/tools/certificates'>
                Sign in to issue certificates
              </Link>
            ) : (
              <p>Checking account…</p>
            )}
            {status}
          </div>
          {member && (
            <div className={s.panel}>
              <div className={s.row}>
                <h2>Issued batches</h2>
                <button type='button' onClick={() => void history.refetch()}>
                  Refresh
                </button>
              </div>
              {history.isError ? (
                <p>Could not load your issued batches. Refresh to try again.</p>
              ) : history.isPending ? (
                <p>Loading…</p>
              ) : !history.data.length ? (
                <p>No certificates issued yet.</p>
              ) : (
                history.data.map((batch) => (
                  <div key={batch['_id']} className={s.stack}>
                    <strong>
                      {batch.title} · {batch.date}
                    </strong>
                    <small>
                      {batch.issuer} · {batch.recipients.length} recipients
                    </small>
                    <small>
                      Combined PDFs contain all recipients. Share individual files privately.
                    </small>
                    <RecipientDownloads batch={batch} run={run} />
                    <div className={s.actions}>
                      <button type='button' onClick={() => void run(() => exportBatch(batch))}>
                        Download ZIP
                      </button>
                      <button
                        type='button'
                        onClick={() => void run(() => exportCertificates(batch))}
                      >
                        Combined PDF
                      </button>
                      <button type='button' onClick={() => void run(() => revoke(batch))}>
                        Revoke batch
                      </button>
                    </div>
                    <hr />
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </fieldset>
    </form>
  );
}

function RecipientDownloads({
  batch,
  run
}: {
  batch: CertificateBatch;
  run: ReturnType<typeof useTask>['run'];
}) {
  const [search, setSearch] = useState('');
  const results = batch.recipients.filter((r) =>
    r.name.toLowerCase().includes(search.trim().toLowerCase())
  );
  return (
    <details>
      <summary>Verification links and individual PDFs</summary>
      <div className={s.stack}>
        <Field
          type='search'
          label='Find a recipient'
          value={search}
          onValue={setSearch}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.preventDefault();
          }}
        />
        {!results.length && <small>No matching recipients.</small>}
        {results.map((r) => (
          <div key={r.id} className={s.row}>
            <Link prefetch={false} href={'/tools/certificates/verify/' + r.id}>
              {r.name}
            </Link>
            <button
              type='button'
              aria-label={'Download PDF for ' + r.name}
              onClick={() => void run(() => exportCertificates(batch, r))}
            >
              Download PDF
            </button>
          </div>
        ))}
      </div>
    </details>
  );
}
