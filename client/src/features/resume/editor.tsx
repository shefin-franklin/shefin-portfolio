'use client';
import { ToolHeader, ToolSurface } from '@/features/tools/surface';
import { useEffect, useState, useRef } from 'react';
import { Icons } from '@/components/icons';
import QueryProvider from '@/components/layout/query-provider';
import { accents, templates, type Resume, resumeIssue } from '#shared/resume';
import { download } from '../studio/files';
import { Content, type EditProps } from './fields';
import { empty, sample, restore, review, keywords, resumeText } from './model';
import { Export, Preview, downloadText, fileName } from './document';
import { Share } from './share';
import s from './resume.module.css';

const key = 'resumeforge-v1';
const tabs = ['Content', 'Design', 'Review', 'Share'] as const;
type Tab = (typeof tabs)[number];
function Design({ doc, update }: EditProps) {
  return (
    <div className={s.stack}>
      <h2>Template</h2>
      {templates.map((template, i) => (
        <button
          key={template}
          className={s.template}
          aria-pressed={doc.template === template}
          onClick={() => update({ ...doc, template })}
        >
          <span className={s.mini} style={{ color: accents[doc.accent] }} data-style={template}>
            <b>Aa</b>
            <i />
            <i />
            <i />
          </span>
          <span>
            <strong>{template}</strong>
            <small>
              {
                [
                  'Bold heading and section rules',
                  'Centered heading and serif type',
                  'Tighter spacing for longer resumes'
                ][i]
              }
            </small>
          </span>
          {template === doc.template && <Icons.circleCheck size={20} />}
        </button>
      ))}
      <h2>Accent color</h2>
      <div className={s.buttons}>
        {(Object.keys(accents) as Resume['accent'][]).map((tone) => (
          <button
            key={tone}
            aria-pressed={tone === doc.accent}
            onClick={() => update({ ...doc, accent: tone })}
          >
            <i className={s.swatch} style={{ background: accents[tone] }} />
            {tone}
          </button>
        ))}
      </div>
      <p>All templates use one column. Blank sections are automatically omitted.</p>
    </div>
  );
}
function Review({
  doc,
  job,
  setJob
}: {
  doc: Resume;
  job: string;
  setJob: (value: string) => void;
}) {
  const checks = review(doc),
    issue = resumeIssue(doc);
  const { found, missing } = keywords(doc, job);
  const plain = resumeText(doc).trim();
  const [copied, notice] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(plain);
      notice('Resume text copied.');
    } catch {
      notice('Copy unavailable. Download the text instead.');
    }
  }
  return (
    <div className={s.stack}>
      <div className={s.row}>
        <h2>ATS checklist</h2>
        <strong>
          {checks.filter((c) => c[0]).length} / {checks.length}
        </strong>
      </div>
      {issue && <p className={s.error}>{issue}</p>}
      {checks.map(([ok, text]) => (
        <div className={s.tip} key={text}>
          {ok ? <Icons.circleCheck size={18} /> : <Icons.circle size={18} />}
          <span>{text}</span>
        </div>
      ))}
      <p>These are writing suggestions. Applicant tracking systems vary by employer.</p>
      <label>
        Job description
        <textarea
          rows={5}
          maxLength={12000}
          value={job}
          placeholder='Paste a job description to compare keywords locally.'
          onChange={(e) => setJob(e.target.value)}
        />
      </label>
      {job.trim() && (
        <>
          <strong>
            Matched terms · {found.length} of {found.length + missing.length}
          </strong>
          <p>{found.join(', ') || 'No terms matched.'}</p>
          <strong>Missing terms</strong>
          <p>{missing.join(', ') || 'None'}</p>
          <small>Compares up to 40 distinct terms. Only include skills you actually have.</small>
        </>
      )}
      <details>
        <summary>Text preview · {plain ? plain.split(/\s+/).length : 0} words</summary>
        <p className='whitespace-pre-wrap'>{plain || 'Add content to preview your resume.'}</p>
      </details>
      <button disabled={!plain} onClick={() => void copy()}>
        Copy plain text
      </button>
      {copied && <small role='status'>{copied}</small>}
      <button onClick={() => downloadText(doc)} disabled={!plain}>
        Download plain text
      </button>
    </div>
  );
}

export default function ResumeForge() {
  return (
    <QueryProvider>
      <Editor />
    </QueryProvider>
  );
}
function Editor() {
  const [doc, setDoc] = useState(empty);
  const [ready, setReady] = useState(false),
    [autosave, enable] = useState(true);
  const [notice, say] = useState(''),
    [saved, status] = useState('Loading draft…');
  const [tab, select] = useState<Tab>('Content'),
    [job, setJob] = useState('');
  const [mobilePreview, show] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const last = useRef<string | null>(null);
  const [undo, setUndo] = useState<Resume[]>([]);
  const [redo, setRedo] = useState<Resume[]>([]);
  useEffect(() => {
    try {
      last.current = localStorage.getItem(key);
      if (last.current) setDoc(restore(last.current));
      if (localStorage.getItem(key + '-off')) enable(false);
    } catch {
      enable(false);
      say('Could not restore local data. Autosave is off. Use a backup to restore your work.');
    }
    status('Saved on this device');
    setReady(true);
  }, []);
  function persist(next: Resume) {
    try {
      const raw = JSON.stringify(next),
        stored = localStorage.getItem(key);
      if (localStorage.getItem(key + '-off') || (stored !== last.current && stored !== raw)) {
        enable(false);
        say('Another tab changed the draft. Download a backup or reload before overwriting it.');
        return;
      }
      if (raw === JSON.stringify(empty)) {
        localStorage.removeItem(key);
        last.current = null;
      } else {
        localStorage.setItem(key, raw);
        last.current = raw;
      }
      status('Saved on this device');
    } catch {
      enable(false);
      say('Browser storage is unavailable. Download a backup before leaving.');
    }
  }
  function edit(next: Resume) {
    setDoc(next);
    say('');
    if (ready && autosave) persist(next);
  }
  function change(next: Resume) {
    setUndo((history) => [...history.slice(-39), doc]);
    setRedo([]);
    edit(next);
  }
  function replace(next: Resume) {
    if (resumeText(doc).trim() || doc.photo)
      if (!confirm('Replace the current local draft? Your published copy will stay unchanged.'))
        return;
    change(next);
    select('Content');
    show(false);
  }
  function reset() {
    if (
      !confirm(
        'Clear this draft and its undo history on this device? Published copies stay online until revoked.'
      )
    )
      return;
    try {
      if (localStorage.getItem(key) !== last.current) {
        enable(false);
        say('Another tab changed the saved draft. Reload to review it before clearing.');
        return;
      }
      localStorage.removeItem(key);
      last.current = null;
      say('');
    } catch {
      say('Could not clear browser storage. Clear site data in your browser.');
    }
    setDoc(empty);
    setJob('');
    setUndo([]);
    setRedo([]);
    select('Content');
    show(false);
  }
  function toggle() {
    try {
      if (autosave) {
        if (
          !confirm(
            'Turn off autosave and remove the saved draft from this browser? The current editor stays open.'
          )
        )
          return;
        if (localStorage.getItem(key) !== last.current) {
          enable(false);
          say('Another tab changed the saved draft. Its copy has been kept.');
          return;
        }
        localStorage.setItem(key + '-off', '1');
        localStorage.removeItem(key);
        last.current = null;
      } else {
        const raw = localStorage.getItem(key);
        if (
          raw &&
          raw !== JSON.stringify(doc) &&
          !confirm('Replace the saved draft with this one?')
        )
          return;
        last.current = raw;
        localStorage.removeItem(key + '-off');
      }
      enable(!autosave);
      say('');
      if (!autosave) persist(doc);
    } catch {
      say('Could not change browser storage settings.');
    }
  }
  const example = !resumeText(doc).trim() && !doc.photo;
  const load = () => replace({ ...sample, template: doc.template, accent: doc.accent });
  const display = example ? { ...sample, template: doc.template, accent: doc.accent } : doc;
  return (
    <ToolSurface className={s.shell}>
      <ToolHeader
        id='resume'
        subtitle={<span aria-live='polite'>{autosave ? saved : 'Autosave off'}</span>}
      >
        <div className={s.toolbar}>
          <div className={s.buttons}>
            <button className={s.mobile} onClick={() => show(!mobilePreview)}>
              {mobilePreview ? 'Edit' : 'Preview'}
            </button>
            <button
              onClick={() => {
                select('Share');
                show(false);
              }}
            >
              <Icons.share size={16} />
              Share
            </button>
            <Export doc={doc} />
          </div>
        </div>
      </ToolHeader>
      {notice && (
        <p className={s.error} role='alert'>
          {notice}
        </p>
      )}
      <div className={s.workspace} data-preview={mobilePreview}>
        <div className={s.editor}>
          <div className={s.tabs}>
            {tabs.map((t) => (
              <button key={t} aria-pressed={t === tab} onClick={() => select(t)}>
                {t}
              </button>
            ))}
          </div>
          <fieldset disabled={!ready}>
            {tab === 'Content' ? (
              <Content doc={doc} update={change} />
            ) : (
              <div className={s.chunk}>
                {tab === 'Design' ? (
                  <Design doc={doc} update={change} />
                ) : tab === 'Review' ? (
                  <Review doc={doc} job={job} setJob={setJob} />
                ) : (
                  <Share doc={doc} restore={replace} />
                )}
              </div>
            )}
          </fieldset>
          <div className={s.utilities}>
            <div className={s.buttons}>
              <button
                disabled={!undo.length}
                onClick={() => {
                  setRedo([...redo, doc]);
                  edit(undo[undo.length - 1]);
                  setUndo(undo.slice(0, -1));
                }}
              >
                Undo
              </button>
              <button
                disabled={!redo.length}
                onClick={() => {
                  setUndo([...undo, doc]);
                  edit(redo[redo.length - 1]);
                  setRedo(redo.slice(0, -1));
                }}
              >
                Redo
              </button>
              <button onClick={load}>Use sample</button>
              <button className={s.danger} onClick={reset}>
                Clear
              </button>
            </div>
            <details>
              <summary>Draft &amp; backup settings</summary>
              <div className={s.stack}>
                <p>
                  Autosave keeps one draft in this browser, even after signing out. Turn it off on
                  shared devices. Your job description is never saved.
                </p>
                <label className={s.check}>
                  <input type='checkbox' checked={autosave} onChange={toggle} />
                  Save on this device
                </label>
                <div className={s.buttons}>
                  <button
                    onClick={() =>
                      download(
                        fileName(doc) + '.json',
                        new Blob([JSON.stringify(doc)], { type: 'application/json' })
                      )
                    }
                  >
                    Download backup
                  </button>
                  <input
                    hidden
                    type='file'
                    accept='.json,application/json'
                    ref={picker}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      try {
                        if (file.size > 1000000) throw Error();
                        replace(restore(await file.text()));
                      } catch {
                        say('Choose a valid ResumeForge JSON backup under 1 MB.');
                      }
                    }}
                  />
                  <button onClick={() => picker.current?.click()}>Restore backup</button>
                </div>
                <small>
                  Downloads use selectable text where supported. Lines with other scripts are saved
                  as images. Choose Print to use system fonts.
                </small>
              </div>
            </details>
          </div>
        </div>
        <Preview doc={display} example={example} load={load} />
      </div>
    </ToolSurface>
  );
}
