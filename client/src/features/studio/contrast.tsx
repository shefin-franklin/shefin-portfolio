'use client';
import { useState } from 'react';
import { hex, ratio, suggest } from './color';
import { download } from './files';
import { Field, useTask } from './ui';
import s from './studio.module.css';

const presets = [
  ['Lagoon', '#08554D', '#E0F6EB'],
  ['Midnight', '#E2E4FF', '#171834'],
  ['Amber', '#FFDA91', '#512713'],
  ['Stone', '#777777', '#FFFFFF']
];
const tests = [
  ['AA · Regular text', 4.5],
  ['AA · Large text', 3],
  ['AAA · Regular text', 7],
  ['AAA · Large text', 4.5],
  ['Non-text UI components', 3]
] as const;
function ColorField({
  label,
  value,
  change
}: {
  label: string;
  value: string;
  change: (v: string) => void;
}) {
  const color = hex(value);
  return (
    <div className={s.colorField}>
      <input
        aria-label={label + ' picker'}
        type='color'
        value={color ?? '#000000'}
        onChange={(e) => change(e.target.value.toUpperCase())}
      />
      <Field label={label} maxLength={7} value={value} aria-invalid={!color} onValue={change} />
    </div>
  );
}
export default function Contrast() {
  const [fg, setFg] = useState(presets[0][1]),
    [bg, setBg] = useState(presets[0][2]);
  const [sample, setSample] = useState('Good design is easy to read.');
  const { run, status, clear, busy } = useTask();
  const text = hex(fg),
    paper = hex(bg);
  const score = text && paper ? ratio(text, paper) : 0;
  const css = ':root {\n  --text: ' + text + ';\n  --surface: ' + paper + ';\n}\n';
  function change(a: string, b: string) {
    clear();
    setFg(a);
    setBg(b);
  }
  return (
    <div className={s.grid}>
      <div className={s.stack}>
        <div className={s.panel}>
          <h2>Color pair</h2>
          <ColorField label='Text color' value={fg} change={(v) => change(v, bg)} />
          <ColorField label='Background color' value={bg} change={(v) => change(fg, v)} />
          {(!text || !paper) && (
            <p role='alert'>Enter three or six hexadecimal digits, such as #FFF or #172732.</p>
          )}
          <div className={s.actions}>
            <button onClick={() => change(bg, fg)}>Swap colors</button>
            {presets.map(([name, a, b]) => (
              <button
                key={name}
                aria-pressed={a === text && b === paper}
                onClick={() => change(a, b)}
              >
                {name}
              </button>
            ))}
          </div>
          <Field label='Preview text' maxLength={160} value={sample} onValue={setSample} />
        </div>
        {text && paper && (
          <div className={s.panel}>
            <h2>CSS variables</h2>
            <pre>{css}</pre>
            <div className={s.actions}>
              <button
                className={s.primary}
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    try {
                      await navigator.clipboard.writeText(css);
                      return 'CSS copied.';
                    } catch {
                      throw Error('Copy unavailable. Select the CSS above or download the file.');
                    }
                  })
                }
              >
                Copy CSS
              </button>
              <button onClick={() => download('colors.css', new Blob([css], { type: 'text/css' }))}>
                Download CSS
              </button>
            </div>
            {status}
          </div>
        )}
      </div>
      {text && paper ? (
        <div className={s.stack}>
          <div className={s.colorPreview} style={{ backgroundColor: paper, color: text }}>
            <strong>Aa</strong>
            <span>{sample || 'Preview'}</span>
            <span>0123456789 · Regular text at 16 px</span>
          </div>
          <div className={s.panel}>
            <div className={s.row}>
              <h2>WCAG 2.2 contrast</h2>
              <strong aria-live='polite' className={s.total}>
                {Math.floor(score * 100) / 100}:1
              </strong>
            </div>
            {tests.map(([name, target]) => (
              <div className={s.row} key={name}>
                <span>
                  {name} · {target}:1
                </span>
                <strong>{score >= target ? 'Pass' : 'Fail'}</strong>
              </div>
            ))}
            <small>
              Large text starts at 24 px or about 18.7 px bold. Results use the unrounded ratio for
              solid sRGB colors.
            </small>
            {score < 7 && (
              <>
                <hr />
                <h2>Adjust text color</h2>
                {[4.5, 7]
                  .filter((t) => score < t)
                  .map((target) => {
                    const color = suggest(text, paper, target);
                    return color ? (
                      <button key={target} onClick={() => change(color, paper)}>
                        Use {color} for {target}:1 or higher
                      </button>
                    ) : (
                      <small key={target}>Change the background to reach {target}:1.</small>
                    );
                  })}
              </>
            )}
          </div>
        </div>
      ) : (
        <div className={s.panel}>The preview will update when both colors are valid.</div>
      )}
    </div>
  );
}
