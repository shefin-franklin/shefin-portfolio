'use client';
import { useState, useMemo } from 'react';
import { useTask } from './ui';
import { download } from './files';
import { compareLines, report, signs } from './comparison';
import s from './studio.module.css';

export default function Compare() {
  const [texts, setTexts] = useState(['', '']);
  const [ignoreCase, setCase] = useState(false),
    [spaces, setSpaces] = useState(false),
    [changes, only] = useState(false);
  const { busy, run, status, clear } = useTask();
  const result = useMemo(() => {
    try {
      return { rows: compareLines(texts[0], texts[1], ignoreCase, spaces) };
    } catch {
      return { rows: [], error: 'Use up to 2,000 lines on each side.' };
    }
  }, [texts, ignoreCase, spaces]);
  const added = result.rows.filter((r) => r.kind === 'added').length,
    removed = result.rows.filter((r) => r.kind === 'removed').length;
  const visible = changes ? result.rows.filter((r) => r.kind !== 'same') : result.rows;
  const active = !!(texts[0] || texts[1]);
  function update(next: string[]) {
    setTexts(next);
    clear();
  }
  async function load(file: File, index: number) {
    if (file.size > 400000) throw Error('Choose a UTF-8 text file under 400 KB.');
    const value = await file.text();
    if (value.includes('\0') || value.includes('\uFFFD') || value.length > 100000)
      throw Error('Choose UTF-8 text up to 100,000 characters.');
    update(texts.with(index, value));
  }
  return (
    <fieldset className={s.stack} disabled={busy}>
      <div className={s.panel}>
        <div className={s.row}>
          <h2>Compare two versions</h2>
          <div className={s.actions}>
            {!active && (
              <button
                onClick={() =>
                  update([
                    'Design workshop\nRoom 12\nFriday at 2 pm',
                    'Design workshop\nRoom 14\nFriday at 2 pm\nBring a laptop'
                  ])
                }
              >
                Try example
              </button>
            )}
            <button disabled={!active} onClick={() => update([texts[1], texts[0]])}>
              Swap
            </button>
            <button
              disabled={!active}
              onClick={() => {
                if (confirm('Clear both drafts?')) update(['', '']);
              }}
            >
              Clear both
            </button>
          </div>
        </div>
        <div className={s.grid}>
          {['Original', 'Revised'].map((label, i) => (
            <div className={s.stack} key={label}>
              <label>
                {label}
                <textarea
                  rows={9}
                  maxLength={100000}
                  spellCheck={false}
                  placeholder={'Paste ' + label.toLowerCase() + ' text'}
                  value={texts[i]}
                  onChange={(e) => update(texts.with(i, e.target.value))}
                />
              </label>
              <input
                type='file'
                aria-label={'Import ' + label.toLowerCase()}
                accept='text/*,.md,.json,.csv'
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) void run(() => load(f, i));
                }}
              />
            </div>
          ))}
        </div>
        <small>
          Local only. Up to 100,000 characters and 2,000 lines per version. Line endings are
          normalized.
        </small>
        <div className={s.actions}>
          <label className={s.check}>
            <input
              type='checkbox'
              checked={ignoreCase}
              onChange={(e) => {
                clear();
                setCase(e.target.checked);
              }}
            />
            Ignore case
          </label>
          <label className={s.check}>
            <input
              type='checkbox'
              checked={spaces}
              onChange={(e) => {
                clear();
                setSpaces(e.target.checked);
              }}
            />
            Ignore extra spaces
          </label>
          <label className={s.check}>
            <input
              type='checkbox'
              checked={changes}
              onChange={(e) => {
                clear();
                only(e.target.checked);
              }}
            />
            Changes only
          </label>
        </div>
        {status}
      </div>
      <div className={s.panel}>
        <div className={s.row}>
          <h2>Line changes</h2>
          <strong aria-live='polite'>
            {!active ? '' : result.error ? '' : added + ' added · ' + removed + ' removed'}
          </strong>
        </div>
        {result.error ? (
          <p role='alert'>{result.error}</p>
        ) : !active ? (
          <p>Paste text or choose the example to see added and removed lines.</p>
        ) : (
          <>
            {!added && !removed && <p>No differences under the selected options.</p>}
            {!!visible.length && (
              <>
                <div className={s.diff}>
                  <div>
                    <b>Old</b>
                    <b>New</b>
                    <b></b>
                    <b>Text</b>
                  </div>
                  {visible.map((r, i) => (
                    <div key={i} data-kind={r.kind}>
                      <span>{r.left}</span>
                      <span>{r.right}</span>
                      <b>{signs[r.kind]}</b>
                      <code>{r.text}</code>
                    </div>
                  ))}
                </div>
                <div className={s.actions}>
                  <button
                    className={s.primary}
                    onClick={() =>
                      download(
                        'comparison.txt',
                        new Blob([report(visible)], { type: 'text/plain;charset=utf-8' })
                      )
                    }
                  >
                    Download report
                  </button>
                  <button
                    onClick={() =>
                      void run(async () => {
                        try {
                          await navigator.clipboard.writeText(report(visible));
                          return 'Report copied.';
                        } catch {
                          throw Error('Clipboard unavailable. Download the report instead.');
                        }
                      })
                    }
                  >
                    Copy report
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </fieldset>
  );
}
