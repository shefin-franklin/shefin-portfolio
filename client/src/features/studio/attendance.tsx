'use client';
import { useState } from 'react';
import { type Attendance, forecast, readCourses } from './attendance-model';
import { Field, useTask } from './ui';
import { download } from './files';
import s from './studio.module.css';

const blank = { name: '', held: '', attended: '', target: '75' };
export default function AttendancePlanner() {
  const [courses, setCourses] = useState<Attendance[]>([]);
  const [draft, setDraft] = useState(blank);
  const [editing, edit] = useState(-1);
  const [previous, remember] = useState<Attendance[]>();
  const { busy, run, status, clear } = useTask();
  function save(next: unknown) {
    const valid = readCourses(next);
    remember(courses);
    setCourses(valid);
  }
  function reset() {
    edit(-1);
    setDraft({ ...blank, target: draft.target });
    clear();
  }
  const met = courses.filter((c) => c.held && 100 * c.attended >= c.target * c.held).length;
  const recorded = courses.filter((c) => c.held).length;
  async function restore(file: File) {
    if (file.size > 65536) throw Error('Select a backup under 64 KB.');
    let data;
    try {
      data = readCourses(JSON.parse(await file.text()));
    } catch {
      throw Error('Choose a valid Attendance Planner JSON backup.');
    }
    if (courses.length && !confirm('Replace your saved courses with this backup?')) return;
    save(data);
    reset();
  }
  return (
    <fieldset disabled={busy} className={s.grid}>
      <div className={s.stack}>
        <form
          className={s.panel}
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              const item = {
                name: draft.name,
                attended: Number(draft.attended),
                held: Number(draft.held),
                target: Number(draft.target)
              };
              save(editing === -1 ? [...courses, item] : courses.with(editing, item));
              reset();
            });
          }}
        >
          <h2>{editing === -1 ? 'Add course' : 'Edit course'}</h2>
          <Field
            label='Course name'
            required
            maxLength={60}
            placeholder='Engineering Mathematics'
            value={draft.name}
            onValue={(name) => setDraft({ ...draft, name })}
          />
          <div className={s.fields}>
            {(['held', 'attended', 'target'] as const).map((key, i) => (
              <Field
                key={key}
                label={['Classes held', 'Classes attended', 'Target (%)'][i]}
                value={draft[key]}
                required
                type='number'
                min={key === 'target' ? 1 : 0}
                max={key === 'target' ? 100 : 100000}
                onValue={(v) => setDraft({ ...draft, [key]: v })}
              />
            ))}
          </div>
          <div className={s.actions}>
            <button className={s.primary}>{editing === -1 ? 'Add course' : 'Save changes'}</button>
            {editing !== -1 && (
              <button type='button' onClick={reset}>
                Cancel
              </button>
            )}
          </div>
          {status}
        </form>
        <div className={s.panel}>
          <h2>Course backup</h2>
          <small>
            Courses stay in this tab. Download your list before leaving to resume later.
          </small>
          <button
            disabled={!courses.length || editing !== -1}
            onClick={() =>
              download(
                'attendance.json',
                new Blob([JSON.stringify(courses)], { type: 'application/json' })
              )
            }
          >
            Download backup
          </button>
          <label>
            Restore backup
            <input
              type='file'
              accept='.json'
              disabled={editing !== -1}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void run(() => restore(f));
              }}
            />
          </label>
        </div>
      </div>
      <div className={s.stack}>
        <div className={s.panel}>
          <div className={s.row}>
            <h2>Attendance overview</h2>
            {previous && (
              <button
                disabled={editing !== -1}
                onClick={() => {
                  setCourses(previous);
                  remember(undefined);
                  clear();
                }}
              >
                Undo
              </button>
            )}
          </div>
          {courses.length ? (
            <strong>
              {met} of {recorded} active courses on target
            </strong>
          ) : (
            <p>Add up to 40 courses. Use Present or Absent to log each new class.</p>
          )}
          <small>
            Each session counts equally. Check your institution’s attendance rules before making
            plans.
          </small>
        </div>
        {courses.map((c, i) => {
          const percentage = c.held ? (100 * c.attended) / c.held : 0;
          const log = (present: number) => {
            clear();
            save(courses.with(i, { ...c, held: c.held + 1, attended: c.attended + present }));
          };
          return (
            <div className={s.panel} key={c.name}>
              <div className={s.row}>
                <h2>{c.name}</h2>
                <strong className={s.total}>
                  {c.held ? Number(percentage.toFixed(3)) + '%' : '—'}
                </strong>
              </div>
              <div className={s.meter} aria-hidden>
                <span style={{ width: percentage + '%' }} />
                <i style={{ left: c.target + '%' }} />
              </div>
              <div className={s.row}>
                <small>
                  {c.attended} of {c.held} attended
                </small>
                <small>Target {c.target}%</small>
              </div>
              <p aria-live='polite'>{forecast(c)}</p>
              <fieldset className={s.actions} disabled={editing !== -1}>
                <button className={s.primary} disabled={c.held >= 100000} onClick={() => log(1)}>
                  Present
                </button>
                <button disabled={c.held >= 100000} onClick={() => log(0)}>
                  Absent
                </button>
                <button
                  onClick={() => {
                    edit(i);
                    clear();
                    setDraft({
                      name: c.name,
                      held: String(c.held),
                      attended: String(c.attended),
                      target: String(c.target)
                    });
                  }}
                >
                  Edit
                </button>
                <button
                  onClick={() => {
                    if (confirm('Remove ' + c.name + '?')) {
                      clear();
                      save(courses.toSpliced(i, 1));
                    }
                  }}
                >
                  Remove
                </button>
              </fieldset>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
