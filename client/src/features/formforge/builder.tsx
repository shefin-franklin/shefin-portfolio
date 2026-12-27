import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  choices,
  custom,
  types,
  themes,
  type Kind,
  type Definition,
  type Question,
  type Workspace
} from '#shared/forms';
import type { Library } from '#shared/events';
import { accept, crop } from '../artwork/crop';
import { useTask } from '../studio/ui';
import { api } from './api';
import s from './forms.module.css';

function make(
  kind: Kind,
  label = 'Untitled question',
  options = ['Option 1', 'Option 2']
): Question {
  return {
    id: crypto.randomUUID(),
    kind,
    label,
    options: custom(kind) ? options : [],
    required: true,
    page: 1,
    correct: ''
  };
}
export const templates = ['Workshop registration', 'Feedback survey', 'Quick quiz', 'Blank form'];
export function starter(index = 0): Definition {
  const track = make('radio', 'How will you attend?', ['In person', 'Online']);
  const questions = [
    [
      track,
      {
        ...make('text', 'Which city are you travelling from?'),
        page: 2,
        when: { id: track.id, equals: 'In person' }
      },
      { ...make('paragraph', 'What would you like to learn?'), page: 2, required: false }
    ],
    [
      make('rating', 'How was your experience?'),
      make('nps', 'How likely are you to recommend us?'),
      { ...make('paragraph', 'How could we improve?'), required: false }
    ],
    [
      {
        ...make('radio', 'Which language styles a web page?', ['HTML', 'CSS', 'SQL']),
        correct: 'CSS'
      },
      { ...make('yesno', 'Can a page have more than one heading?'), correct: 'Yes' }
    ],
    [make('text')]
  ][index];
  return {
    title: templates[index],
    description: '',
    theme: 'Forest',
    banner: '',
    questions,
    limit: 100,
    deadline: '',
    unique: true,
    quiz: index === 2,
    pass: 70,
    issuer: '',
    event: '',
    notify: false,
    hook: false,
    thanks: 'Thank you for your response.'
  };
}
function localDate(date: string) {
  if (!date) return '';
  const value = new Date(date);
  return new Date(value.getTime() - value.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
export function Builder({
  uploading,
  d,
  update,
  workspace: w,
  member
}: {
  uploading: (value: boolean) => void;
  d: Definition;
  update: (d: Definition) => void;
  workspace?: Workspace;
  member?: string;
}) {
  const [selected, select] = useState(0);
  const questions = d.questions;
  const index = Math.min(selected, questions.length - 1);
  const q = questions[index];
  const { busy, status, run } = useTask();
  const owned = !w || w.role === 'owner';
  const locked = !!w?.count;
  const events = useQuery({
    queryKey: ['form-events', member],
    enabled: !!member && owned,
    queryFn: () => api<Library>('events/mine', member)
  });
  function patch(fields: Partial<Definition>) {
    update({ ...d, ...fields });
  }
  function edit(fields: Partial<Question>) {
    patch({ questions: questions.with(index, { ...q, ...fields }) });
  }
  function move(from: number, to: number) {
    if (from === to || from < 0 || to < 0 || to >= questions.length || from >= questions.length)
      return;
    const list = questions.toSpliced(from, 1).toSpliced(to, 0, questions[from]);
    patch({ questions: list.map((item, i) => ({ ...item, page: questions[i].page })) });
    select(to);
  }
  function add(copy = false, newPage = false) {
    const item = copy ? { ...q, id: crypto.randomUUID() } : make('text');
    const page = questions.at(-1)!.page + Number(newPage);
    patch({ questions: [...questions, { ...item, page }] });
    select(questions.length);
  }
  const parents = questions.slice(0, index).filter((x) => choices(x).length);
  const parent = parents.find((x) => x.id === q.when?.id);
  const split = index > 0 && q.page !== questions[index - 1].page;
  return (
    <div className={s.stack}>
      <div className={s.card}>
        <div className={s.row}>
          <h2>Form details</h2>
          <small>Free plan · 100 responses</small>
        </div>
        <label>
          Form title
          <input
            disabled={locked}
            maxLength={90}
            value={d.title}
            onChange={(e) => patch({ title: e.target.value })}
          />
        </label>
        <label>
          Description
          <textarea
            rows={2}
            placeholder='What should respondents know?'
            maxLength={900}
            value={d.description}
            onChange={(e) => patch({ description: e.target.value })}
          />
        </label>
        <div className={s.two}>
          <label>
            Accent
            <select
              value={d.theme}
              onChange={(e) => patch({ theme: e.target.value as Definition['theme'] })}
            >
              {Object.keys(themes).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <label>
            Banner · up to 2 MB
            <input
              disabled={busy}
              type='file'
              accept={accept}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file)
                  void run(async () => {
                    try {
                      uploading(true);
                      patch({ banner: await crop(file, 'banner') });
                    } catch {
                      throw Error('Choose a JPEG, PNG or WebP under 2 MB.');
                    } finally {
                      uploading(false);
                    }
                  });
              }}
            />
          </label>
        </div>
        {d.banner && <button onClick={() => patch({ banner: '' })}>Remove banner</button>}
        {status}
      </div>
      {locked && (
        <p>
          Questions, title and grading are locked while responses exist. Duplicate this form to
          change them.
        </p>
      )}
      <fieldset disabled={locked || busy} className={s.card}>
        <div className={s.row}>
          <h2>Questions</h2>
          <small>{questions.length} / 30</small>
        </div>
        <small>Name and email are included. Drag questions to reorder or use the arrows.</small>
        <div className={s.list}>
          {questions.map((item, i) => (
            <button
              key={item.id}
              aria-pressed={i === index}
              draggable={!locked}
              onDragStart={(e) => e.dataTransfer.setData('application/x-formforge', item.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                move(
                  questions.findIndex(
                    (x) => x.id === e.dataTransfer.getData('application/x-formforge')
                  ),
                  i
                );
              }}
              onClick={() => select(i)}
            >
              <span>⠿　{String(i + 1).padStart(2, '0')}</span>
              <strong>{item.label || 'Untitled question'}</strong>
              <small>Page {item.page}</small>
            </button>
          ))}
        </div>
        <div className={s.row}>
          <button disabled={questions.length === 30} onClick={() => add()}>
            + Question
          </button>
          <button
            disabled={questions.length === 30 || questions.at(-1)!.page >= 8}
            onClick={() => add(false, true)}
          >
            + Page
          </button>
          <button
            aria-label='Move question up'
            disabled={!index}
            onClick={() => move(index, index - 1)}
          >
            ↑
          </button>
          <button
            aria-label='Move question down'
            disabled={index === questions.length - 1}
            onClick={() => move(index, index + 1)}
          >
            ↓
          </button>
        </div>
        <hr />
        <label>
          Question {index + 1}
          <input
            maxLength={180}
            value={q.label}
            onChange={(e) => edit({ label: e.target.value })}
          />
        </label>
        <label>
          Answer type
          <select
            value={q.kind}
            onChange={(e) => {
              const kind = e.target.value as Kind;
              edit({
                kind,
                correct: '',
                options: custom(kind)
                  ? q.options.length
                    ? q.options
                    : ['Option 1', 'Option 2']
                  : []
              });
            }}
          >
            {Object.entries(types).map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </label>
        {custom(q.kind) && (
          <label>
            Options · one per line
            <textarea
              rows={3}
              value={q.options.join('\n')}
              onChange={(e) => edit({ options: e.target.value.split('\n') })}
            />
          </label>
        )}
        <div className={s.row}>
          <label className={s.check}>
            <input
              type='checkbox'
              checked={q.required}
              onChange={(e) => edit({ required: e.target.checked })}
            />
            Required
          </label>
          {index > 0 && (
            <label className={s.check}>
              <input
                type='checkbox'
                disabled={!split && questions.at(-1)!.page >= 8}
                checked={split}
                onChange={() =>
                  patch({
                    questions: questions.map((v, i) =>
                      i < index ? v : { ...v, page: v.page + (split ? -1 : 1) }
                    )
                  })
                }
              />
              Start a page
            </label>
          )}
        </div>
        {(!!parents.length || q.when) && (
          <div className={s.two}>
            <label>
              Show when
              <select
                value={q.when?.id ?? ''}
                onChange={(e) => {
                  const source = parents.find((x) => x.id === e.target.value);
                  edit({
                    when: source ? { id: source.id, equals: choices(source)[0] } : undefined
                  });
                }}
              >
                <option value=''>Always visible</option>
                {q.when && !parent && <option value={q.when.id}>Fix missing source</option>}
                {parents.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
            {parent && (
              <label>
                Answer includes
                <select
                  value={q.when?.equals}
                  onChange={(e) => edit({ when: { id: parent.id, equals: e.target.value } })}
                >
                  {choices(parent).map((opt, i) => (
                    <option key={i}>{opt}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}
        {d.quiz && q.kind !== 'multi' && choices(q).length > 0 && (
          <label>
            Correct answer · 1 point
            <select value={q.correct} onChange={(e) => edit({ correct: e.target.value })}>
              <option value=''>Ungraded</option>
              {choices(q).map((v, i) => (
                <option key={i}>{v}</option>
              ))}
            </select>
          </label>
        )}
        <div className={s.row}>
          <button disabled={questions.length >= 30} onClick={() => add(true)}>
            Duplicate question
          </button>
          <button
            disabled={questions.length === 1}
            onClick={() => {
              const list = questions.toSpliced(index, 1);
              const pages = [...new Set(list.map((v) => v.page))];
              patch({
                questions: list.map((v) => ({
                  ...v,
                  page: pages.indexOf(v.page) + 1,
                  when: v.when?.id === q.id ? undefined : v.when
                }))
              });
              select(Math.max(0, index - 1));
            }}
          >
            Remove question
          </button>
        </div>
      </fieldset>
      <div className={s.card}>
        <h2>Collection settings</h2>
        <div className={s.two}>
          <label>
            Response limit
            <input
              type='number'
              min={1}
              max={100}
              value={d.limit || ''}
              onChange={(e) => patch({ limit: +e.target.value })}
            />
          </label>
          <label>
            Deadline · local time
            <input
              type='datetime-local'
              value={localDate(d.deadline)}
              onChange={(e) =>
                patch({ deadline: e.target.value ? new Date(e.target.value).toISOString() : '' })
              }
            />
          </label>
        </div>
        <label className={s.check}>
          <input
            type='checkbox'
            checked={d.unique}
            onChange={(e) => patch({ unique: e.target.checked })}
          />
          One response per email
        </label>
        <label className={s.check}>
          <input
            type='checkbox'
            disabled={locked}
            checked={d.quiz}
            onChange={(e) => patch({ quiz: e.target.checked })}
          />
          Grade quiz automatically
        </label>
        {d.quiz && (
          <small>Set correct answers in Questions. Each graded question is worth one point.</small>
        )}
        <label>
          Certificate issuer · leave blank to disable
          <input
            disabled={!owned || locked}
            maxLength={90}
            value={d.issuer}
            placeholder='Your organization'
            onChange={(e) => patch({ issuer: e.target.value })}
          />
        </label>
        {d.quiz && d.issuer && (
          <label>
            Required score (%)
            <input
              disabled={locked}
              type='number'
              min={0}
              max={100}
              value={d.pass}
              onChange={(e) => patch({ pass: +e.target.value })}
            />
          </label>
        )}
        {owned && member && (
          <label>
            Link an EventForge event
            <select value={d.event} onChange={(e) => patch({ event: e.target.value })}>
              <option value=''>No event</option>
              {events.data?.events
                .filter((e) => e.role === 'owner' && ['open', 'paused'].includes(e.phase))
                .map((e) => (
                  <option value={e.id} key={e.id}>
                    {e.details.title}
                  </option>
                ))}
            </select>
          </label>
        )}
        {owned && w && (
          <>
            <label className={s.check}>
              <input
                type='checkbox'
                checked={d.notify}
                disabled={!w.mailReady && !d.notify}
                onChange={(e) => patch({ notify: e.target.checked })}
              />
              Email me on submission {!w.mailReady && '· Mailtrap unavailable'}
            </label>
            <label className={s.check}>
              <input
                type='checkbox'
                checked={d.hook}
                disabled={!w.hookReady && !d.hook}
                onChange={(e) => patch({ hook: e.target.checked })}
              />
              Signed webhook {!w.hookReady && '· server setup needed'}
            </label>
          </>
        )}
        <label>
          Confirmation message
          <input
            value={d.thanks}
            maxLength={240}
            onChange={(e) => patch({ thanks: e.target.value })}
          />
        </label>
      </div>
    </div>
  );
}
