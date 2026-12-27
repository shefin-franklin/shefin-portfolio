'use client';
import { useEffect, useRef, useState } from 'react';
import type { PDFPage, PDFFont } from 'pdf-lib';
import { Field, useTask } from './ui';
import { download, zip } from './files';
import { pages, retainedPages, selectionError } from './pages';
import { PdfPreview } from './pdf-preview';
import s from './studio.module.css';

const modes = {
  Merge: 'Select 2–20 PDFs with up to 300 pages in total. Arrange the files in reading order.',
  Split: 'Extract the selected pages into one PDF or download separate files in a ZIP.',
  'Delete pages':
    'Create a copy without the selected pages. This is not a redaction tool. Keep the original file.',
  Rotate: 'Rotate the selected pages clockwise. Other pages stay in place.',
  Annotate: 'Add a text label to the selected pages. Other pages stay in place.',
  'Number pages':
    'Add a centered footer with the original page number and total on selected pages.',
  Handout:
    'Arrange selected pages on A4 for printing. This creates flattened images without interactive links or selectable text.',
  'Export images':
    'Save pages as PNG or JPEG up to 3000 pixels per side. Multiple pages download as a ZIP.',
  'Extract text':
    'Download selectable text in page order as a UTF-8 text file. Scanned images require OCR. Columns may read out of order.',
  Compress:
    'For scanned documents up to 75 pages. Converts every page to a JPEG, removing searchable text, links and forms. Small PDFs can grow.'
};
type Mode = keyof typeof modes;
const size = (bytes: number) => (bytes / 1024).toFixed(1) + ' KB';
function labelPosition(
  page: PDFPage,
  font: PDFFont,
  text: string,
  position: string,
  alignment: string,
  numbered: boolean
) {
  const { x, y, width: w, height: h } = page.getCropBox();
  const angle = ((page.getRotation().angle % 360) + 360) % 360;
  const sideways = angle === 90 || angle === 270;
  const width = sideways ? h : w,
    height = sideways ? w : h;
  let units;
  try {
    units = font.widthOfTextAtSize(text, 1);
  } catch {
    throw Error('Use Latin text supported by the PDF Helvetica font.');
  }
  const fontSize = Math.min(numbered ? 10 : 18, (width * 0.9) / units, height * 0.04);
  if (fontSize < 6) throw Error('Shorten your label to fit the page.');
  const padding = width * 0.05;
  const remaining = width - units * fontSize;
  const a =
      alignment === 'Center'
        ? remaining / 2
        : alignment === 'Right'
          ? remaining - padding
          : padding,
    b = numbered
      ? Math.min(24, height * 0.055)
      : height * (position === 'Top' ? 0.91 : position === 'Middle' ? 0.5 : 0.055);
  const [dx, dy] =
    angle === 90
      ? [w - b, a]
      : angle === 180
        ? [w - a, h - b]
        : angle === 270
          ? [b, h - a]
          : [a, b];
  return { x: x + dx, y: y + dy, size: fontSize };
}

export default function Pdf() {
  const [mode, setMode] = useState<Mode>('Merge');
  const [mergeFiles, setMergeFiles] = useState<File[]>([]);
  const [single, setSingle] = useState<File[]>([]);
  const files = mode === 'Merge' ? mergeFiles : single;
  const setFiles = mode === 'Merge' ? setMergeFiles : setSingle;
  const [preview, setPreview] = useState<number | null>(null);
  const [selectionIssue, setSelectionIssue] = useState('');
  const [range, setRange] = useState('');
  const [separate, setSeparate] = useState(true);
  const [rotation, setRotation] = useState('90');
  const [text, setText] = useState('');
  const [position, setPosition] = useState('Top');
  const [alignment, setAlignment] = useState('Left');
  const [ink, setInk] = useState('Teal');
  const [perSheet, setPerSheet] = useState<2 | 4 | 6>(4);
  const [format, setFormat] = useState<'png' | 'jpeg'>('png');
  const [quality, setQuality] = useState('0.7');
  const { busy, run, status, clear } = useTask();
  const operation = useRef<AbortController | null>(null);
  const [progress, setProgress] = useState('');
  useEffect(() => () => operation.current?.abort(), []);
  const total = files.reduce((n, f) => n + f.size, 0);
  function resetFeedback() {
    clear();
    setPreview(null);
    setSelectionIssue('');
  }
  function move(index: number, step: number) {
    resetFeedback();
    const next = files.slice();
    next.splice(index + step, 0, ...next.splice(index, 1));
    setFiles(next);
  }
  async function processFiles() {
    if (files.length < (mode === 'Merge' ? 2 : 1)) throw Error('Select the required files first.');

    if (selectionIssue) throw Error(selectionIssue);
    setPreview(null);
    if (
      mode === 'Compress' ||
      mode === 'Handout' ||
      mode === 'Export images' ||
      mode === 'Extract text'
    ) {
      const controller = new AbortController();
      operation.current = controller;
      setProgress('Opening PDF…');
      try {
        if (mode !== 'Compress') {
          const { extract } = await import('./extract');
          return await extract(
            files[0],
            range,
            mode === 'Extract text' ? 'text' : mode === 'Handout' ? perSheet : format,
            controller.signal,
            setProgress
          );
        }
        const { compress } = await import('./compress');
        controller.signal.throwIfAborted();
        const data = await compress(
          await files[0].arrayBuffer(),
          +quality,
          controller.signal,
          (page, count) => setProgress('Compressing page ' + page + ' of ' + count + '…')
        );
        controller.signal.throwIfAborted();
        if (!data || data.length >= total)
          return 'The original is already smaller. Kept your original file.';
        download('compress.pdf', data);
        return 'Downloaded ' + size(data.length) + ' · saved ' + size(total - data.length);
      } catch (error) {
        if (controller.signal.aborted)
          return mode !== 'Compress'
            ? 'Export cancelled.'
            : 'Compression cancelled. Your original file is unchanged.';
        throw error;
      } finally {
        operation.current = null;
        setProgress('');
      }
    }
    const { PDFDocument, degrees, StandardFonts, rgb } = await import('pdf-lib');
    const load = async (file: File) => {
      const doc = await PDFDocument.load(await file.arrayBuffer()).catch(() => {
        throw Error('Unable to open ' + file.name + '. Choose a valid, unencrypted PDF.');
      });
      if (!doc.getPageCount() || doc.getPageCount() > 300)
        throw Error('Use PDFs with 1–300 pages.');
      return doc;
    };
    const result = async () => {
      if (mode === 'Merge') {
        const out = await PDFDocument.create();
        for (const file of files) {
          const source = await load(file);
          if (out.getPageCount() + source.getPageCount() > 300)
            throw Error('Merge up to 300 pages.');
          for (const page of await out.copyPages(source, source.getPageIndices()))
            out.addPage(page);
        }
        return out.save();
      }
      const doc = await load(files[0]);
      const indices =
        mode === 'Delete pages'
          ? retainedPages(range, doc.getPageCount())
          : pages(range, doc.getPageCount());
      if (mode === 'Split' || mode === 'Delete pages') {
        if (mode === 'Split' && separate) {
          const parts: Record<string, Uint8Array> = {};
          let outputSize = 0;
          for (const i of indices) {
            const out = await PDFDocument.create();
            out.addPage((await out.copyPages(doc, [i]))[0]);
            const file = await out.save();
            outputSize += file.length;
            if (outputSize > 100 * 1024 ** 2)
              throw Error('The ZIP would exceed 100 MB. Select fewer pages per download.');
            parts['page-' + String(i + 1).padStart(3, '0') + '.pdf'] = file;
          }
          await zip('pages.zip', parts);
          return;
        }
        const out = await PDFDocument.create();
        for (const page of await out.copyPages(doc, indices)) out.addPage(page);
        return out.save();
      }
      if (mode === 'Rotate') {
        for (const i of indices) {
          const page = doc.getPage(i);
          page.setRotation(
            degrees((((page.getRotation().angle + Number(rotation)) % 360) + 360) % 360)
          );
        }
      } else {
        const numbered = mode === 'Number pages';
        if (!numbered && !text.trim()) throw Error('Enter a label.');
        const font = await doc.embedFont(StandardFonts.HelveticaBold);
        for (const i of indices) {
          const page = doc.getPage(i);
          const label = numbered ? 'Page ' + (i + 1) + ' of ' + doc.getPageCount() : text.trim();
          page.drawText(label, {
            ...labelPosition(
              page,
              font,
              label,
              position,
              numbered ? 'Center' : alignment,
              numbered
            ),
            font,
            rotate: degrees(page.getRotation().angle),
            color:
              numbered || ink === 'Slate'
                ? rgb(0.15, 0.23, 0.29)
                : ink === 'White'
                  ? rgb(1, 1, 1)
                  : rgb(0.02, 0.36, 0.32)
          });
        }
      }
      return doc.save();
    };
    const data = await result();
    if (!data) return 'Downloaded individual pages in pages.zip.';
    download((mode === 'Number pages' ? 'numbered' : mode.toLowerCase()) + '.pdf', data);
    return 'Downloaded ' + size(data.length);
  }
  return (
    <form
      className={s.stack}
      onSubmit={(e) => {
        e.preventDefault();
        void run(processFiles);
      }}
    >
      <div className={s.actions}>
        {(Object.keys(modes) as Mode[]).map((key) => (
          <button
            type='button'
            key={key}
            aria-pressed={key === mode}
            disabled={busy}
            onClick={() => {
              resetFeedback();
              setMode(key);
            }}
          >
            {key}
          </button>
        ))}
      </div>
      <fieldset className={s.grid} disabled={busy} onChange={clear}>
        <div className={s.panel}>
          <h2>{mode} PDFs</h2>
          <p>{modes[mode]}</p>
          <label>
            {mode === 'Merge' ? 'Add PDFs' : 'Select PDF'}
            <input
              type='file'
              accept='application/pdf,.pdf'
              multiple={mode === 'Merge'}
              onChange={(e) => {
                const added = Array.from(e.target.files ?? []);
                e.target.value = '';
                if (!added.length) return;
                resetFeedback();
                const next = mode === 'Merge' ? [...files, ...added] : added;
                const issue = selectionError(next);
                if (issue) {
                  setSelectionIssue(issue);
                  return;
                }
                if (mode !== 'Merge') setRange('');
                setFiles(next);
              }}
            />
          </label>
          {selectionIssue && (
            <div className={s.stack}>
              <p role='alert' className={s.error}>
                {selectionIssue} Your file list is unchanged.
              </p>
              <button type='button' onClick={resetFeedback}>
                Dismiss
              </button>
            </div>
          )}
          {mode !== 'Merge' && mode !== 'Compress' && (
            <Field
              label={mode === 'Delete pages' ? 'Pages to remove' : 'Pages (blank for all)'}
              placeholder='1, 3-5, 9'
              value={range}
              maxLength={1200}
              onValue={setRange}
            />
          )}
          {mode === 'Handout' && (
            <label>
              Pages per sheet
              <select
                value={perSheet}
                onChange={(e) =>
                  setPerSheet(e.target.value === '2' ? 2 : e.target.value === '6' ? 6 : 4)
                }
              >
                <option value='2'>2 · landscape</option>
                <option value='4'>4 · portrait</option>
                <option value='6'>6 · portrait</option>
              </select>
            </label>
          )}
          {mode === 'Rotate' && (
            <label>
              Angle
              <select value={rotation} onChange={(e) => setRotation(e.target.value)}>
                {[90, 180, 270].map((n) => (
                  <option key={n} value={n}>
                    {n}°
                  </option>
                ))}
              </select>
            </label>
          )}
          {mode === 'Export images' && (
            <label>
              Image format
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value === 'png' ? 'png' : 'jpeg')}
              >
                <option value='png'>PNG · lossless</option>
                <option value='jpeg'>JPEG · smaller files</option>
              </select>
            </label>
          )}
          {mode === 'Split' && (
            <label className={s.check}>
              <input
                type='checkbox'
                checked={separate}
                onChange={(e) => setSeparate(e.target.checked)}
              />
              One file per page
            </label>
          )}
          {mode === 'Annotate' && (
            <>
              <Field
                label='Text label'
                required
                maxLength={100}
                value={text}
                onValue={setText}
                placeholder='For review'
              />
              <label>
                Position
                <select value={position} onChange={(e) => setPosition(e.target.value)}>
                  {['Top', 'Middle', 'Bottom'].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <label>
                Alignment
                <select value={alignment} onChange={(e) => setAlignment(e.target.value)}>
                  {['Left', 'Center', 'Right'].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <label>
                Text color
                <select value={ink} onChange={(e) => setInk(e.target.value)}>
                  {['Teal', 'Slate', 'White'].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            </>
          )}
          {mode === 'Compress' && (
            <label>
              Compression
              <select value={quality} onChange={(e) => setQuality(e.target.value)}>
                <option value='0.7'>Balanced</option>
                <option value='0.45'>Smaller file</option>
              </select>
            </label>
          )}
        </div>
        <div className={s.panel}>
          <h2>Files · {size(total)}</h2>
          {!files.length && (
            <div className={s.preview}>
              <p>Your PDFs will appear here.</p>
            </div>
          )}
          {files.map((f, i) => (
            <div className={s.row} key={i}>
              <strong>
                {i + 1}. {f.name}
              </strong>
              <div className={s.actions}>
                <button
                  type='button'
                  aria-expanded={preview === i}
                  onClick={() => setPreview(preview === i ? null : i)}
                >
                  {preview === i ? 'Close preview' : 'Preview'}
                </button>
                {i > 0 && (
                  <button type='button' onClick={() => move(i, -1)}>
                    Move up
                  </button>
                )}
                {i < files.length - 1 && (
                  <button type='button' onClick={() => move(i, 1)}>
                    Move down
                  </button>
                )}
                <button
                  type='button'
                  onClick={() => {
                    resetFeedback();
                    setFiles(files.filter((_, j) => i !== j));
                    if (mode !== 'Merge') setRange('');
                  }}
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
          {preview !== null && <PdfPreview key={preview} file={files[preview]} />}
          {files.length > 1 && (
            <button
              type='button'
              onClick={() => {
                resetFeedback();
                setFiles([]);
              }}
            >
              Clear all files
            </button>
          )}
          <button
            className={s.primary}
            disabled={!!selectionIssue || files.length < (mode === 'Merge' ? 2 : 1)}
          >
            {mode} and download
          </button>
          {!progress && status}
          <small>
            Files stay on this device. Use unsigned, unlocked PDFs up to 50 MB in total. Editing may
            invalidate digital signatures.
          </small>
        </div>
      </fieldset>
      {progress && (
        <div className={s.row}>
          <span role='status'>{progress}</span>
          <button type='button' onClick={() => operation.current?.abort()}>
            {mode === 'Compress' ? 'Cancel compression' : 'Cancel export'}
          </button>
        </div>
      )}
    </form>
  );
}
