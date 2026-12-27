'use client';
import { useState, useEffect, type CSSProperties } from 'react';
import Image from 'next/image';
import {
  choices,
  evaluate,
  visible,
  themes,
  type Question,
  type Answers,
  type PublicForm
} from '#shared/forms';
import { useTask } from '../studio/ui';
import { download } from '../studio/files';
import { ToolSurface } from '../tools/surface';
import { api } from './api';
import s from './forms.module.css';

export function PublicPage({ id }: { id: string }) {
  const [data, set] = useState<PublicForm>();
  const [error, fail] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    void api<PublicForm>('forms/public/' + id, undefined, undefined, controller.signal)
      .then(set)
      .catch((e) => {
        if (!controller.signal.aborted) fail(e.message);
      });
    return () => controller.abort();
  }, [id]);
  return (
    <ToolSurface className={s.shell}>
      {data ? <Respond form={data} id={id} /> : <p role='status'>{error || 'Opening form…'}</p>}
    </ToolSurface>
  );
}

function Answer({
  q,
  setReading,
  value,
  change
}: {
  q: Question;
  setReading: (active: boolean) => void;
  value?: string | string[];
  change: (value: string | string[]) => void;
}) {
  const options = choices(q);
  const file = useTask();
  const label = q.label + (q.required ? ' *' : '');
  const props = {
    'aria-label': q.label,
    required: q.required,
    value: typeof value === 'string' ? value : '',
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
      change(e.target.value)
  };
  if (q.kind === 'file')
    return (
      <div className={s.stack}>
        <label>
          {label}
          <input
            type='file'
            accept='image/png,image/jpeg,application/pdf'
            disabled={file.busy}
            onChange={(e) => {
              const picked = e.target.files?.[0];
              change('');
              if (picked)
                void file.run(async () => {
                  if (picked.size > 384 * 1024) throw Error('Choose a file under 384 KB.');
                  setReading(true);
                  const result = await new Promise<string>((resolve, reject) => {
                    const reader = new FileReader();
                    reader.addEventListener('load', () => resolve(String(reader.result)));
                    reader.addEventListener('error', () => reject(Error('Cannot read this file.')));
                    reader.readAsDataURL(picked);
                  }).finally(() => setReading(false));
                  change(result);
                });
            }}
          />
        </label>
        <small>{value ? 'Attachment ready. ' : ''}PDF, PNG or JPEG · 384 KB maximum</small>
        {file.status}
      </div>
    );
  if (q.kind === 'select')
    return (
      <label>
        {label}
        <select {...props}>
          <option value=''>Choose an option</option>
          {options.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
    );
  if (options.length) {
    const multi = q.kind === 'multi';
    const list = Array.isArray(value) ? value : [];
    return (
      <fieldset className={s.stack}>
        <legend>{label}</legend>
        <div className={s.row}>
          {options.map((v) => (
            <label className={s.option} key={v}>
              <input
                type={multi || q.kind === 'consent' ? 'checkbox' : 'radio'}
                name={q.id}
                checked={multi ? list.includes(v) : value === v}
                onChange={(e) =>
                  change(
                    multi
                      ? e.target.checked
                        ? [...list, v]
                        : list.filter((x) => x !== v)
                      : e.target.checked
                        ? v
                        : ''
                  )
                }
              />
              {q.kind === 'rating' ? v + ' ★' : v}
            </label>
          ))}
        </div>
      </fieldset>
    );
  }
  const number = ['number', 'integer', 'percent'].includes(q.kind);
  const type = number
    ? 'number'
    : q.kind === 'name'
      ? 'text'
      : q.kind === 'datetime'
        ? 'datetime-local'
        : q.kind;
  return (
    <label>
      {label}
      {['paragraph', 'address'].includes(q.kind) ? (
        <textarea {...props} rows={4} maxLength={q.kind === 'paragraph' ? 2000 : 320} />
      ) : (
        <input
          {...props}
          type={type}
          step={number && q.kind !== 'integer' ? 'any' : undefined}
          maxLength={320}
        />
      )}
    </label>
  );
}
type Receipt = { id: string; score: number; total: number; certificate?: string; date: string };
export function Respond({ form: d, id }: { form: PublicForm; id?: string }) {
  const [values, set] = useState<Answers>({});
  const [name, setName] = useState(''),
    [email, setEmail] = useState('');
  const [page, go] = useState(1);
  const [reading, setReading] = useState(false);
  const [receipt, done] = useState<Receipt>();
  const { run, status, busy, clear } = useTask();
  const fields = visible(d.questions, values);
  const pages = [...new Set([1, ...fields.map((q) => q.page)])];
  const index = pages.indexOf(page);
  const current = fields.filter((q) => q.page === page);
  const next = pages[index + 1];
  const verification = '/tools/certificates/verify/' + receipt?.certificate;
  async function submit() {
    if (reading) throw Error('Wait for the attachment to finish loading.');
    const check = evaluate(
      current.map((q) => ({ ...q, when: undefined })),
      values,
      false
    );
    if (check.error) throw Error(check.error);
    if (next) {
      go(next);
      return;
    }
    if (!id) {
      const grade = evaluate(d.questions, values, d.quiz);
      return (
        'Preview complete. No data was sent.' +
        (grade.total ? ' Score ' + grade.score + ' / ' + grade.total : '')
      );
    }
    const answers = Object.fromEntries(fields.map((q) => [q.id, values[q.id]]));
    done(
      await api<Receipt>('forms/public/' + id, undefined, {
        name,
        email,
        answers,
        consent: true,
        version: d.version
      })
    );
  }
  return (
    <div className={s.paper} style={{ '--brand': themes[d.theme] } as CSSProperties}>
      {d.banner && (
        <Image src={d.banner} unoptimized alt='' width={960} height={320} className={s.banner} />
      )}
      <div className={s.body}>
        <div className={s.row}>
          <strong className={s.brand}>FormForge</strong>
          <small>{!id ? 'Preview' : d.quiz ? 'Quiz' : 'Form'}</small>
        </div>
        <h1>{d.title}</h1>
        {receipt ? (
          <>
            <h2>{d.thanks || 'Response received'}</h2>
            {receipt.total > 0 && (
              <p>
                Score · {receipt.score} / {receipt.total}
              </p>
            )}
            <small>Receipt · {receipt.id}</small>
            {receipt.certificate && (
              <>
                <a href={verification} target='_blank' rel='noreferrer'>
                  Verify certificate ↗
                </a>
                <button
                  className={s.primary}
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      const { certificateFile } = await import('../studio/certificate-pdf');
                      download(
                        'certificate.pdf',
                        await certificateFile(
                          {
                            name: name.trim(),
                            title: d.title,
                            issuer: d.issuer,
                            date: receipt.date
                          },
                          location.origin + verification
                        )
                      );
                    })
                  }
                >
                  Download certificate
                </button>
              </>
            )}
          </>
        ) : (
          <>
            {d.description && <p>{d.description}</p>}
            {d.deadline && <small>Closes {new Date(d.deadline).toLocaleString()}</small>}
            {d.event && (
              <a target='_blank' rel='noreferrer' href={'/tools/eventforge/' + d.event}>
                View event and book tickets ↗
              </a>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void run(submit);
              }}
            >
              <fieldset disabled={busy || reading} className={s.stack}>
                <small>
                  Step {index + 1} of {pages.length} · * Required
                </small>
                <progress value={index + 1} max={pages.length} />
                {page === 1 && (
                  <>
                    <label>
                      Full name *
                      <input
                        required
                        autoComplete='name'
                        maxLength={90}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </label>
                    <label>
                      Email address *
                      <input
                        type='email'
                        required
                        autoComplete='email'
                        maxLength={180}
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </label>
                  </>
                )}
                {current.map((q) => (
                  <Answer
                    setReading={setReading}
                    q={q}
                    value={values[q.id]}
                    key={q.id}
                    change={(v) => {
                      set((old) => ({ ...old, [q.id]: v }));
                      clear();
                    }}
                  />
                ))}
                {!next && (
                  <>
                    <small>
                      Never submit passwords, financial details or sensitive documents.{' '}
                      {d.issuer &&
                        'Certificate verification links show your name and award details.'}
                    </small>
                    <label className={s.check}>
                      <input required type='checkbox' />I agree to share my details and answers with
                      this form’s team.
                    </label>
                  </>
                )}
                <div className={s.row}>
                  {index > 0 && (
                    <button
                      type='button'
                      onClick={() => {
                        clear();
                        go(pages[index - 1]);
                      }}
                    >
                      Back
                    </button>
                  )}
                  <button className={s.primary}>
                    {next ? 'Continue' : id ? 'Submit response' : 'Test submission'}
                  </button>
                </div>
              </fieldset>
            </form>
          </>
        )}
        {status}
      </div>
    </div>
  );
}
