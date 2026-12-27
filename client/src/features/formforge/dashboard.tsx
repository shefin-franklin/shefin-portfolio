import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { choices, type Entry, type Workspace } from '#shared/forms';
import { api, text } from './api';
import { download } from '../studio/files';
import { useTask } from '../studio/ui';
import s from './forms.module.css';
type Report = { version: number; rows: Entry[]; bytes: number };
export function Dashboard({
  w,
  member,
  remove
}: {
  w: Workspace;
  member: string;
  remove: (id: string) => void;
}) {
  const [query, search] = useState('');
  const { busy, run, status } = useTask();
  const data = useQuery({
    queryKey: ['form-responses', member, w.id, w.version],
    queryFn: ({ signal }) => api<Report>('forms/' + w.id + '/responses', member, undefined, signal),
    refetchInterval: 10000,
    gcTime: 0,
    retry: false
  });
  if (data.error) return <p role='alert'>{data.error.message}</p>;
  if (!data.data) return <p>Loading responses…</p>;
  if (data.data.version !== w.version)
    return (
      <p>
        Form updated. <button onClick={() => location.reload()}>Reload dashboard</button>
      </p>
    );
  const { rows, bytes } = data.data;
  const d = w.config;
  const filtered = rows
    .filter((r) =>
      [r.name, r.email, ...Object.values(r.answers).map(text)]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    )
    .toReversed();
  const graded = rows.filter((r) => r.total);
  const average = graded.length
    ? Math.round(graded.reduce((sum, r) => sum + (100 * r.score) / r.total, 0) / graded.length) +
      '%'
    : '—';
  async function file(row: Entry) {
    const { data } = await api<{ data: string }>('forms/' + w.id + '/files/' + row.id, member);
    const type = data.slice(5, data.indexOf(';'));
    const bytes = Uint8Array.from(atob(data.slice(data.indexOf(',') + 1)), (v) => v.charCodeAt(0));
    download(
      row.id + '.' + type.split('/')[1],
      new Blob([bytes], { type: 'application/octet-stream' })
    );
  }
  return (
    <div className={s.stack}>
      <div className={s.card}>
        <div className={s.toolbar}>
          <h2>{d.title}</h2>
          <small>Updates every 10 seconds</small>
        </div>
        <div className={s.metrics}>
          <div>
            <small>Responses</small>
            <h2>
              {rows.length} / {d.limit}
            </h2>
            <progress value={rows.length} max={d.limit} />
          </div>
          <div>
            <small>Storage used</small>
            <h2>{(bytes / 1000000).toFixed(2)} MB</h2>
            <progress value={bytes} max={10000000} />
          </div>
          <div>
            <small>{d.quiz ? 'Average score' : 'Certificates'}</small>
            <h2>{d.quiz ? average : rows.filter((r) => r.certificate).length}</h2>
          </div>
        </div>
        {rows.length > 0 &&
          d.questions
            .filter((q) => choices(q).length)
            .map((q) => (
              <details key={q.id}>
                <summary>{q.label}</summary>
                {choices(q).map((v) => {
                  const n = rows.filter((r) => {
                    const a = r.answers[q.id];
                    return Array.isArray(a) ? a.includes(v) : a === v;
                  }).length;
                  return (
                    <div key={v} className={s.bar}>
                      <span>{v}</span>
                      <progress max={rows.length} value={n} />
                      <strong>{n}</strong>
                    </div>
                  );
                })}
              </details>
            ))}
      </div>
      <fieldset className={s.card} disabled={busy}>
        <h2>Responses · {filtered.length}</h2>
        <label>
          Search responses
          <input type='search' value={query} onChange={(e) => search(e.target.value)} />
        </label>
        <div className={s.row}>
          {(['CSV', 'Excel', 'PDF'] as const).map((type) => (
            <button
              key={type}
              disabled={!filtered.length}
              onClick={() =>
                void run(async () => {
                  const { report } = await import('./exports');
                  await report(d, filtered, type);
                })
              }
            >
              Download {type}
            </button>
          ))}
        </div>
        <small>
          Exports include matching responses. PDF summarizes the roster. Attachments are downloaded
          separately. Only open files from trusted senders.
        </small>
        {status}
        {!filtered.length && (
          <p>
            {rows.length
              ? 'No matching responses.'
              : 'No responses yet. Share the published link to collect responses.'}
          </p>
        )}
        {filtered.map((r) => (
          <details key={r.id}>
            <summary>
              {r.name} · {r.email} · {new Date(r.at).toLocaleString()}{' '}
              {r.total ? ' · ' + r.score + '/' + r.total : ''}
            </summary>
            <div className={s.stack}>
              {d.questions
                .filter((q) => r.answers[q.id])
                .map((q) => (
                  <div key={q.id}>
                    <strong>{q.label}</strong>
                    <p>{text(r.answers[q.id])}</p>
                    {q.kind === 'file' && (
                      <button onClick={() => void run(() => file(r))}>Download attachment</button>
                    )}
                  </div>
                ))}
              {r.certificate && (
                <a
                  target='_blank'
                  rel='noreferrer'
                  href={'/tools/certificates/verify/' + r.certificate}
                >
                  Verify certificate ↗
                </a>
              )}
              {w.role === 'owner' && (
                <button
                  className={s.danger}
                  onClick={() => {
                    if (confirm('Delete this response and revoke its certificate?')) remove(r.id);
                  }}
                >
                  Delete response
                </button>
              )}
            </div>
          </details>
        ))}
      </fieldset>
    </div>
  );
}
