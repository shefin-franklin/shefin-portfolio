'use client';
import Link from 'next/link';
import { useState } from 'react';
import { lab, utilityIds, type Utility } from './registry';
import { download } from '../studio/files';
import { useTask } from '../studio/ui';
import s from '../studio/studio.module.css';
import styles from './lab.module.css';

export default function Editor({ id }: { id: Utility }) {
  const item = lab[id];
  const examples = item.fields.map((f) => f.example);
  const [values, set] = useState(examples);
  const [answer, show] = useState('');
  const [error, warn] = useState('');
  const { run, status, clear, busy } = useTask();
  const current = values.every((v, i) => v === examples[i]);
  function update(next: string[]) {
    set(next);
    show('');
    warn('');
    clear();
  }
  function submit() {
    clear();
    warn('');
    try {
      const output = item.run(values);
      if (!output) throw Error('No output for these values. Try another input.');
      show(output);
    } catch (e) {
      show('');
      warn(
        e instanceof URIError || e instanceof TypeError || e instanceof DOMException
          ? 'Check the input format and try again.'
          : e instanceof Error
            ? e.message
            : 'Check the inputs.'
      );
    }
  }
  const related = utilityIds.filter((k) => lab[k].group === item.group);
  const i = related.indexOf(id);
  return (
    <div className={s.stack}>
      <div className={s.grid}>
        <form
          className={s.panel}
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div className={s.row}>
            <h2>Inputs</h2>
            <small>{current ? 'Example values' : 'Custom values'}</small>
          </div>
          {item.fields.map((f, k) => {
            const props = {
              value: values[k],
              onChange: (
                e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
              ) => update(values.with(k, e.target.value)),
              required: true
            };
            return (
              <label key={k}>
                {f.label}
                {f.options ? (
                  <select {...props}>
                    {f.options.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                ) : f.text ? (
                  <textarea
                    {...props}
                    rows={
                      id === 'json-format' || item.group === 'Writing' || item.group === 'Developer'
                        ? 5
                        : 2
                    }
                    maxLength={30000}
                    spellCheck={false}
                  />
                ) : (
                  <input
                    {...props}
                    type='number'
                    step={f.integer ? 1 : 'any'}
                    min={f.min}
                    max={f.max}
                  />
                )}
              </label>
            );
          })}
          <div className={s.actions}>
            <button className={s.primary}>Run tool</button>
            <button type='button' onClick={() => update(examples)}>
              Reset example
            </button>
            <button
              type='button'
              onClick={() => update(item.fields.map((f) => (f.options ? f.example : '')))}
            >
              Clear
            </button>
          </div>
          {error && <p role='alert'>{error}</p>}
        </form>
        <div className={s.panel}>
          <div className={s.row}>
            <h2>Result</h2>
            <small>{item.group}</small>
          </div>
          <div className={styles.output} aria-live='polite'>
            {answer || 'Run the example or enter your own values.'}
          </div>
          <div className={s.actions}>
            <button
              disabled={!answer || busy}
              onClick={() =>
                void run(async () => {
                  try {
                    await navigator.clipboard.writeText(answer);
                    return 'Result copied.';
                  } catch {
                    throw Error('Copy unavailable. Select the result or download it.');
                  }
                })
              }
            >
              Copy result
            </button>
            <button
              disabled={!answer}
              onClick={() =>
                download(id + '.txt', new Blob([answer], { type: 'text/plain;charset=utf-8' }))
              }
            >
              Download TXT
            </button>
          </div>
          {status}
          <small>Calculations run on this device. Inputs are cleared when you leave.</small>
          {item.group === 'Money' && (
            <small>
              Use one currency throughout. Estimates assume fixed rates and exclude fees unless
              entered.
            </small>
          )}
          {item.group === 'Geometry' && (
            <small>
              Use one length unit throughout. Areas use square units and volumes use cubic units.
            </small>
          )}
        </div>
      </div>
      <div className={s.panel}>
        <div className={s.row}>
          <h2>More in {item.group}</h2>
          <Link href={'/tools?group=' + item.group}>All {related.length} tools →</Link>
        </div>
        <div className={s.fields}>
          {[1, 2, 3].map((offset) => {
            const key = related[(i + offset) % related.length];
            return (
              <Link key={key} prefetch={false} href={'/tools/' + key}>
                {lab[key].title}
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
