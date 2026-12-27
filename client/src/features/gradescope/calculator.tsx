'use client';

import { ToolHeader, ToolSurface } from '@/features/tools/surface';
import { download } from '../studio/files';
import Link from 'next/link';
import { useSyncExternalStore, useState, useEffect, useRef } from 'react';
import { z } from 'zod';
import {
  average,
  course,
  cumulative,
  emptyTerm,
  gradePoints,
  plan,
  scales,
  semester,
  suggestions,
  value,
  type Course,
  type Term
} from './grades';
import { departments, starter, templates } from './templates';
import s from './style.module.css';

const key = 'gradescope.v1';
const field = z.string().max(120);
const saved = z.object({
  branch: field,
  template: z.enum(templates),
  scale: z.enum(['standard', 'alternate']),
  selected: z.int().min(0).max(7),
  target: field,
  extra: field,
  terms: z
    .array(
      z.object({
        quick: z.boolean(),
        sgpa: field,
        credits: field,
        courses: z
          .array(z.object({ name: field, credits: field, grade: field, points: field }))
          .max(40)
      })
    )
    .length(8)
});
type Sheet = z.infer<typeof saved>;

function fresh(): Sheet {
  const terms = Array.from({ length: 8 }, emptyTerm);

  return {
    branch: departments[0],
    template: templates[0],
    selected: 0,
    scale: 'standard',
    terms,
    target: '8.50',
    extra: ''
  };
}
function display(n: number | null) {
  return n === null ? '—' : (Math.round((n + 1e-10) * 100) / 100).toFixed(2);
}

function NumberField({
  id,
  label,
  raw,
  onChange,
  max = 10,
  placeholder = '0',
  positive = false
}: {
  id?: string;
  label: string;
  raw: string;
  onChange: (next: string) => void;
  max?: number;
  placeholder?: string;
  positive?: boolean;
}) {
  const invalid = raw !== '' && (value(raw, max) === null || (positive && Number(raw) === 0));
  return (
    <input
      id={id}
      aria-label={label}
      aria-invalid={invalid}
      inputMode='decimal'
      placeholder={placeholder}
      maxLength={6}
      value={raw}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

// Restore after hydration. Only explicit edits write to browser storage.
const subscribe = () => () => {};
export function GradeScope({ projectHref }: { projectHref?: string }) {
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
  return <Workbook key={String(mounted)} mounted={mounted} projectHref={projectHref} />;
}

function restore(mounted: boolean): {
  sheet: Sheet;
  status: 'loading' | 'saved' | 'unavailable';
  raw?: string | null;
} {
  if (!mounted) return { sheet: fresh(), status: 'loading' as const };
  try {
    const raw = localStorage.getItem(key);
    return { raw, sheet: raw ? saved.parse(JSON.parse(raw)) : fresh(), status: 'saved' as const };
  } catch {
    return { sheet: fresh(), status: 'unavailable' as const };
  }
}

function Workbook({ mounted, projectHref }: { mounted: boolean; projectHref?: string }) {
  const [{ sheet, status: storage, raw }, setWorkbook] = useState(() => restore(mounted));
  const baseline = useRef(raw);
  const [conflict, setConflict] = useState(false);
  useEffect(() => {
    function changed(event: StorageEvent) {
      if (
        (event.key === key || event.key === null) &&
        event.storageArea === localStorage &&
        localStorage.getItem(key) !== baseline.current
      )
        setConflict(true);
    }
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, []);
  const [importStatus, notify] = useState('');
  async function load(file: File) {
    try {
      if (file.size > 1024 * 1024) throw Error();
      const data = saved.parse(JSON.parse(await file.text()));
      if (!confirm('Replace the current eight semesters with this backup?')) return;
      save(data);
      setOverall(false);
      notify('Workbook restored.');
    } catch {
      notify('Choose a valid GradeScope JSON backup under 1 MB.');
    }
  }
  const [overall, setOverall] = useState(false);
  function save(next: Sheet, clear = false, overwrite = false) {
    try {
      if (!overwrite && (conflict || localStorage.getItem(key) !== baseline.current)) {
        setConflict(true);
        setWorkbook({ sheet: next, status: 'unavailable' });
        return;
      }
      if (clear) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(next));
      baseline.current = clear ? null : JSON.stringify(next);
      setConflict(false);
      setWorkbook({ sheet: next, status: 'saved' });
    } catch {
      setWorkbook({ sheet: next, status: 'unavailable' });
    }
  }
  const { branch, template, selected, terms, scale, target, extra } = sheet;
  const term = terms[selected];
  const rows = term.courses;
  const results = terms.map((t) => semester(t, scale));
  const all = cumulative(results);
  const active = results[selected];
  const stats = overall ? all : active;
  const goal = value(target);
  const future = overall && extra !== '' ? value(extra, 300) : 0;
  const projection = goal !== null && future !== null ? plan(stats, goal, future) : null;
  const grades =
    !overall && projection?.possible ? suggestions(rows, scale, projection.required) : [];
  const measure = overall ? 'CGPA' : 'SGPA';
  const score = average(stats);
  const update = (patch: Partial<Sheet>) => save({ ...sheet, ...patch });
  function edit(index: number, patch: Partial<Term>) {
    update({ terms: terms.map((t, i) => (i === index ? { ...t, ...patch } : t)) });
  }
  function change(i: number, patch: Partial<Course>) {
    edit(selected, { courses: rows.map((r, j) => (i === j ? { ...r, ...patch } : r)) });
  }
  function open(index: number) {
    update({ selected: index });
    setOverall(false);
  }
  function reset() {
    if (!confirm('Clear all eight semesters and planning settings on this device?')) return;
    save(fresh(), true);
    setOverall(false);
  }
  function apply() {
    if (
      rows.length &&
      !confirm(
        'Replace the course list and grades for S' + (selected + 1) + ' with the starter layout?'
      )
    )
      return;
    edit(selected, { courses: starter(template, branch, selected), quick: false });
  }
  function changeScale(next: Sheet['scale']) {
    if (next === scale) return;
    if (
      terms.some((t) =>
        t.courses.some((r) => r.grade && r.grade !== 'exclude' && r.grade !== 'points')
      ) &&
      !confirm(
        'Recalculate all letter grades on this scale? Grades absent from the new scale will keep their original numeric points.'
      )
    )
      return;
    update({
      scale: next,
      terms: terms.map((t) => ({
        ...t,
        courses: t.courses.map((row) => {
          const old = gradePoints(row, scale);
          return old !== null && row.grade !== 'points' && !Object.hasOwn(scales[next], row.grade)
            ? { ...row, grade: 'points', points: String(old) }
            : row;
        })
      }))
    });
  }
  return (
    <ToolSurface className={s.page}>
      <div className={s.report}>
        <h2>GradeScope · KTU B.Tech</h2>
        <div className={s.reportTitle}>{overall ? 'Academic summary' : 'Semester report'}</div>
        <p>
          {branch || 'Custom department'} ·{' '}
          {overall ? 'Semester history' : 'Semester ' + (selected + 1)}
        </p>
        <div className={s.scoreBlock}>
          <h3>
            {stats.pending ? 'Provisional ' : ''}
            {measure} <strong>{display(score)}</strong> / 10
          </h3>
          <p>
            {Number(stats.credits.toFixed(2))} counted credits · {Number(stats.pending.toFixed(2))}{' '}
            pending credits
          </p>
        </div>
        {stats.invalid && <p>Incomplete or invalid inputs. Check the grade card.</p>}
        <table>
          <thead>
            <tr>
              <th>{overall ? 'Semester' : 'Course'}</th>
              <th>Credits</th>
              <th>{overall ? 'SGPA' : 'Grade'}</th>
            </tr>
          </thead>
          <tbody>
            {overall ? (
              results.map((r, i) => (
                <tr key={i}>
                  <td>
                    S{i + 1}
                    {r.pending > 0 ? ' (partial)' : ''}
                  </td>
                  <td>{Number(r.credits.toFixed(2))}</td>
                  <td>{r.invalid ? 'Check inputs' : display(average(r))}</td>
                </tr>
              ))
            ) : term.quick ? (
              <tr>
                <td>Reported SGPA</td>
                <td>{term.credits}</td>
                <td>{term.sgpa}</td>
              </tr>
            ) : (
              rows.map((r, i) => (
                <tr key={i}>
                  <td>{r.name || 'Course ' + (i + 1)}</td>
                  <td>{r.credits}</td>
                  <td>
                    {r.grade === 'exclude' || value(r.credits, 100) === 0
                      ? 'Excluded'
                      : r.grade === 'points'
                        ? r.points
                        : r.grade || 'Pending'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        {goal !== null && (
          <h3>
            Target {measure} {display(goal)}
          </h3>
        )}
        {projection && (
          <p>
            {projection.possible
              ? 'Average needed ' + display(projection.required)
              : 'Target beyond reach'}{' '}
            across {Number(projection.remaining.toFixed(2))} remaining credits. Highest possible{' '}
            {measure} {display(projection.maximum)}.
          </p>
        )}
        {grades.length > 0 && (
          <p>Example grades — {grades.map((r) => r.name + ' (' + r.grade + ')').join(', ')}</p>
        )}
        <div className={s.scaleNote}>
          <h3>Grade points</h3>
          <p>
            {Object.entries(scales[scale])
              .map(([k, v]) => k + ' = ' + v)
              .join(' · ')}
          </p>
          <p>Independent estimate. Confirm course credits and grading rules with KTU.</p>
        </div>
      </div>
      <ToolHeader id='gradescope'>
        <div className={s.tools}>
          <button
            onClick={() =>
              download(
                'gradescope.json',
                new Blob([JSON.stringify(sheet)], { type: 'application/json' })
              )
            }
          >
            Backup
          </button>
          <label className={s.restore}>
            Restore
            <input
              className='sr-only'
              type='file'
              accept='.json'
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void load(file);
              }}
            />
          </label>
          <button onClick={() => window.print()}>Print / PDF</button>
          <button onClick={reset}>Clear all</button>
        </div>
      </ToolHeader>
      {conflict && (
        <div className={s.box} role='alert'>
          <p>
            The saved workbook changed or could not be read. Autosave is paused. Back up your edits
            before switching copies.
          </p>
          <div className={s.tools}>
            <button
              onClick={() => {
                const next = restore(true);
                if (next.status !== 'saved') {
                  notify('Cannot read the saved copy.');
                  return;
                }
                if (!confirm('Discard this tab’s edits and load the saved workbook?')) return;
                baseline.current = next.raw;
                setWorkbook(next);
                setConflict(false);
                notify('');
              }}
            >
              Load saved copy
            </button>
            <button
              onClick={() => {
                if (confirm('Overwrite the saved workbook with this tab’s copy?'))
                  save(sheet, false, true);
              }}
            >
              Keep this copy
            </button>
          </div>
        </div>
      )}
      {importStatus && (
        <p role='status' className='print:hidden'>
          {importStatus}
        </p>
      )}
      <div className={s.layout}>
        <div className={s.left}>
          <div className={s.box}>
            <div className={s.switcher}>
              <button aria-pressed={!overall} onClick={() => setOverall(false)}>
                Semester · SGPA
              </button>
              <button aria-pressed={overall} onClick={() => setOverall(true)}>
                Overall · CGPA
              </button>
            </div>
            {overall ? (
              <>
                <h2>Semester history</h2>
                <p className={s.note}>
                  Use course grades or enter a reported SGPA with its GPA credits. Only the selected
                  method counts for each semester.
                </p>
                <div className={s.history}>
                  <div className={s.labels}>
                    <span>Term</span>
                    <span>Input method</span>
                    <span>Credits</span>
                    <span>SGPA</span>
                  </div>
                  {terms.map((t, i) => (
                    <div key={i}>
                      <button
                        className={s.text}
                        onClick={() => open(i)}
                        aria-label={'Open semester ' + (i + 1)}
                      >
                        S{i + 1} ↗
                      </button>
                      <select
                        aria-label={'S' + (i + 1) + ' method'}
                        value={t.quick ? 'quick' : 'courses'}
                        onChange={(e) => edit(i, { quick: e.target.value === 'quick' })}
                      >
                        <option value='courses'>Courses</option>
                        <option value='quick'>SGPA</option>
                      </select>
                      {t.quick ? (
                        <>
                          <NumberField
                            label={'S' + (i + 1) + ' credits'}
                            raw={t.credits}
                            max={100}
                            positive
                            onChange={(credits) => edit(i, { credits })}
                          />
                          <NumberField
                            label={'S' + (i + 1) + ' SGPA'}
                            raw={t.sgpa}
                            placeholder='0–10'
                            onChange={(sgpa) => edit(i, { sgpa })}
                          />
                        </>
                      ) : (
                        <>
                          <span>{Number(results[i].credits.toFixed(2)) || '—'}</span>
                          <strong>
                            {results[i].invalid ? 'Check' : display(average(results[i]))}
                            {results[i].pending > 0 ? ' *' : ''}
                          </strong>
                        </>
                      )}
                    </div>
                  ))}
                </div>
                <p className={s.note}>
                  * Pending grades are left out of the current average and included in the target
                  plan. Select a semester to edit its courses.
                </p>
              </>
            ) : (
              <>
                <div className={s.semesters} role='group' aria-label='Semester'>
                  {terms.map((_, i) => (
                    <button key={i} aria-pressed={selected === i} onClick={() => open(i)}>
                      S{i + 1}
                    </button>
                  ))}
                </div>
                <div className={s.row}>
                  <h2>Semester {selected + 1}</h2>
                  <button className={s.text} onClick={() => edit(selected, { quick: !term.quick })}>
                    {term.quick ? 'Use courses' : 'Enter SGPA instead'}
                  </button>
                </div>
                {term.quick ? (
                  <>
                    <div className={s.fields}>
                      <label htmlFor='reported'>
                        Reported SGPA
                        <NumberField
                          id='reported'
                          label='Reported SGPA'
                          raw={term.sgpa}
                          onChange={(sgpa) => edit(selected, { sgpa })}
                        />
                      </label>
                      <label htmlFor='credits'>
                        GPA credits
                        <NumberField
                          id='credits'
                          label='GPA credits'
                          max={100}
                          positive
                          raw={term.credits}
                          onChange={(credits) => edit(selected, { credits })}
                        />
                      </label>
                    </div>
                    <p className={s.note}>
                      Enter both values from your grade card. Saved course rows are paused in this
                      mode.
                    </p>
                  </>
                ) : (
                  <>
                    <div className={s.fields}>
                      <label>
                        Department
                        <select
                          value={departments.includes(branch) ? branch : ''}
                          onChange={(e) => {
                            const next = e.target.value;
                            const layout = !next
                              ? templates[3]
                              : /Civil|Mechanical|Production|Industrial|Automobile|Aeronautical/.test(
                                    next
                                  )
                                ? templates[1]
                                : templates[0];
                            update({
                              branch: next,
                              template: template === templates[2] ? template : layout
                            });
                          }}
                        >
                          {departments.map((name) => (
                            <option key={name}>{name}</option>
                          ))}
                          <option value=''>Other department</option>
                        </select>
                      </label>
                      <label>
                        Starter layout
                        <select
                          value={template}
                          onChange={(e) => update({ template: e.target.value })}
                        >
                          {templates.map((t) => (
                            <option key={t}>{t}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                    {!departments.includes(branch) && (
                      <label>
                        Department name
                        <input
                          maxLength={120}
                          placeholder='Type any KTU B.Tech branch'
                          value={branch}
                          onChange={(e) => update({ branch: e.target.value })}
                        />
                      </label>
                    )}
                    <div className={s.row}>
                      <p className={s.note}>
                        Layouts are examples. Check course names, credits and the grade scale
                        against your grade card.
                      </p>
                      {rows.length > 0 && (
                        <button className={s.text} onClick={apply}>
                          Load layout
                        </button>
                      )}
                    </div>
                    {!rows.length && (
                      <div className={s.empty}>
                        <strong>Start with your S{selected + 1} courses</strong>
                        <p className={s.note}>
                          Use the layout above or add individual subjects, labs and electives below.
                        </p>
                        <button onClick={apply}>
                          {template === templates[3]
                            ? 'Create a blank row'
                            : 'Use ' +
                              starter(template, branch, selected).length +
                              ' starter courses'}
                        </button>
                      </div>
                    )}
                    {rows.length > 0 && (
                      <div className={s.courses}>
                        <div className={s.labels}>
                          <span>Course</span>
                          <span>Credits</span>
                          <span>Grade</span>
                          <span />
                        </div>
                        {rows.map((r, i) => (
                          <div key={i}>
                            <input
                              aria-label={'Course ' + (i + 1)}
                              maxLength={120}
                              placeholder={'Course ' + (i + 1)}
                              value={r.name}
                              onChange={(e) => change(i, { name: e.target.value })}
                            />
                            <label className={s.creditInput} htmlFor={'credit-' + i}>
                              <span>Credits</span>
                              <NumberField
                                id={'credit-' + i}
                                label={'Credits ' + (i + 1)}
                                raw={r.credits}
                                max={100}
                                onChange={(credits) => change(i, { credits })}
                              />
                            </label>
                            <div>
                              <select
                                aria-label={'Grade ' + (i + 1)}
                                value={r.grade}
                                onChange={(e) => change(i, { grade: e.target.value })}
                              >
                                <option value=''>Pending</option>
                                {Object.entries(scales[scale]).map(([grade, n]) => (
                                  <option key={grade} value={grade}>
                                    {grade} · {n}
                                  </option>
                                ))}
                                <option value='points'>Points</option>
                                <option value='exclude'>Exclude</option>
                              </select>
                              {r.grade === 'points' && (
                                <NumberField
                                  label={'Grade points ' + (i + 1)}
                                  raw={r.points}
                                  placeholder='0–10'
                                  onChange={(points) => change(i, { points })}
                                />
                              )}
                            </div>
                            <button
                              className={s.remove}
                              aria-label={'Remove course ' + (i + 1)}
                              onClick={() =>
                                edit(selected, { courses: rows.filter((_, j) => j !== i) })
                              }
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <button
                      className={s.add}
                      disabled={rows.length >= 40}
                      onClick={() => edit(selected, { courses: [...rows, course()] })}
                    >
                      + Add course
                    </button>
                    {rows.length > 0 && (
                      <div className={s.row}>
                        <p className={s.note}>
                          S{selected + 1} · {Number((active.credits + active.pending).toFixed(2))}{' '}
                          GPA credits
                        </p>
                        <button
                          className={s.text}
                          onClick={() => {
                            if (confirm('Clear all course rows in S' + (selected + 1) + '?'))
                              edit(selected, { courses: [] });
                          }}
                        >
                          Clear courses
                        </button>
                      </div>
                    )}
                    <p className={s.note}>
                      Leave future grades pending. Choose Exclude for non-GPA courses or Points to
                      enter a value from 0 to 10.
                    </p>
                  </>
                )}
              </>
            )}
            {stats.invalid && (
              <p role='alert'>
                Check the entries. Use 0–10 for grades, up to 100 credits and at most two decimals.
                Reported SGPA needs positive credits.
              </p>
            )}
          </div>
          <details className={s.box}>
            <summary>Grade scale &amp; calculation rules</summary>
            <label>
              Letter scale for all semesters
              <select
                value={scale}
                onChange={(e) =>
                  changeScale(e.target.value === 'alternate' ? 'alternate' : 'standard')
                }
              >
                <option value='standard'>10-point · P = 5.5</option>
                <option value='alternate'>10-point · P = 5</option>
              </select>
            </label>
            <p>
              {Object.entries(scales[scale])
                .map(([k, v]) => k + ' = ' + v)
                .join(' · ')}
            </p>
            <p>
              SGPA is the sum of grade points × course credits divided by counted semester credits.
              CGPA uses the same calculation across semesters. Reported SGPAs can introduce rounding
              differences.
            </p>
            <p>
              F counts as zero with credits included. For a cleared backlog, replace the earlier
              grade. Exclude non-credit or pass-only courses and any attempts omitted by your
              regulations. Zero credits never change GPA.
            </p>
            <p>
              This independent estimate covers S1–S8, including lateral entry. Skip unused terms.
              Confirm your scale, course allocation and treatment of failures against your{' '}
              <a href='https://ktu.edu.in/' target='_blank' rel='noreferrer'>
                KTU regulations
              </a>{' '}
              before planning.
            </p>
          </details>
        </div>
        <aside>
          <div className={s.score} aria-live='polite'>
            <div className={s.row}>
              <div>
                <p className={s.kicker}>
                  {stats.pending ? 'Provisional' : 'Current'} {measure}
                </p>
                <strong>{display(score)}</strong> / 10
              </div>
              <svg width='94' height='94' viewBox='0 0 100 100' aria-hidden>
                <circle
                  cx='50'
                  cy='50'
                  r='42'
                  stroke='currentColor'
                  strokeOpacity={0.18}
                  strokeWidth='9'
                  fill='none'
                />
                <circle
                  cx='50'
                  cy='50'
                  r='42'
                  stroke='currentColor'
                  strokeWidth='9'
                  fill='none'
                  pathLength='100'
                  strokeDasharray={(score ?? 0) * 10 + ' 100'}
                  transform='rotate(-90 50 50)'
                />
                <path
                  d='M32 64V51M50 64V39M68 64V28'
                  stroke='currentColor'
                  strokeWidth='9'
                  strokeLinecap='round'
                />
              </svg>
            </div>
            <div className={s.metrics}>
              <div>
                <b>{display(average(overall ? active : all))}</b>
                <span>{overall ? 'S' + (selected + 1) + ' SGPA' : 'CGPA'}</span>
              </div>
              <div>
                <b>{Number(stats.credits.toFixed(2))}</b>
                <span>Counted cr.</span>
              </div>
              <div>
                <b>{Number(stats.pending.toFixed(2))}</b>
                <span>Pending cr.</span>
              </div>
            </div>
            {stats.failed > 0 && (
              <p>{Number(stats.failed.toFixed(2))} credits counted at zero points</p>
            )}
          </div>
          <div className={s.box}>
            <h2>Target planner</h2>
            <label htmlFor='target'>
              Target {measure}
              <NumberField
                id='target'
                label={'Target ' + measure}
                raw={target}
                onChange={(target) => update({ target })}
              />
            </label>
            {overall && (
              <label htmlFor='future'>
                Additional future credits
                <NumberField
                  id='future'
                  label='Additional future credits'
                  raw={extra}
                  max={300}
                  onChange={(extra) => update({ extra })}
                />
              </label>
            )}
            <div className={s.plan} aria-live='polite'>
              {goal === null || future === null ? (
                <p>
                  Use a target from 0 to 10 and up to 300 future credits, with at most two decimals.
                </p>
              ) : stats.invalid ? (
                <p>Correct your inputs to update the plan.</p>
              ) : projection ? (
                <>
                  {projection.possible ? (
                    <>
                      <b>{display(projection.required)}</b>
                      <p>
                        Average needed across {Number(projection.remaining.toFixed(2))} remaining
                        credits.
                      </p>
                    </>
                  ) : (
                    <p>
                      <strong>Beyond reach with these credits.</strong> Try a lower goal or check
                      your remaining credits.
                    </p>
                  )}
                  <p>
                    Highest possible {measure} <strong>{display(projection.maximum)}</strong>
                  </p>
                </>
              ) : (
                <p>
                  {score !== null && (score >= goal ? 'Target reached. ' : 'Below target. ')}
                  {overall
                    ? 'Enter future credits to plan ahead.'
                    : 'Add courses with pending grades or use Overall to plan future terms.'}
                </p>
              )}
            </div>
            {grades.length > 0 && (
              <>
                <h3>One possible grade mix</h3>
                {grades.map((r) => (
                  <div key={r.index} className={s.mix}>
                    <span>{r.name}</span>
                    <b>{r.grade}</b>
                  </div>
                ))}
              </>
            )}
            <p className={s.note}>
              {overall
                ? 'Additional credits should exclude the pending credits already listed.'
                : 'Estimated using your selected scale. Passing requirements still apply.'}
            </p>
          </div>
          <p className={s.note}>
            {conflict
              ? 'Unsaved changes in this tab.'
              : storage === 'saved'
                ? 'Saved in this browser only.'
                : storage === 'loading'
                  ? 'Loading your sheet…'
                  : 'Local saving unavailable. Print to keep a copy.'}{' '}
            {projectHref && (
              <Link prefetch={false} href={projectHref}>
                Project notes ↗
              </Link>
            )}
          </p>
        </aside>
      </div>
    </ToolSurface>
  );
}
