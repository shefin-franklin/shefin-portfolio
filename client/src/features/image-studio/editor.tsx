'use client';
import { ToolHeader, ToolSurface } from '@/features/tools/surface';
import { useEffect, useRef, useState, useEffectEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Icons } from '@/components/icons';
import { download, zip } from '../studio/files';
import { prepare, exportFile, type Source, accept } from './render';
import {
  bytes,
  change,
  defaultOutput,
  dimensions,
  fresh,
  initial,
  outputName,
  step,
  valid,
  validLimit,
  type History,
  type Settings
} from './model';
import { Resize, Adjust, Mark, OutputSettings } from './controls';
import { Preview, type Mode } from './preview';
import { sample } from './sample';
import s from './studio.module.css';

type Item = { id: number; source: Source; history: History };
const tabs = ['Size', 'Adjust', 'Watermark', 'Export'] as const;
const maxFiles = 20;
export default function ImageStudio() {
  const [items, store] = useState<Item[]>([]);
  const [selected, select] = useState(0);
  const [mode, setMode] = useState<Mode>('edit');
  const [tab, setTab] = useState<(typeof tabs)[number]>('Size');
  const [paper, setPaper] = useState('A4');
  const [gallery, setGallery] = useState(true);
  const [out, setOut] = useState(defaultOutput);
  const [hover, highlight] = useState(false);
  const [note, say] = useState(''),
    [error, warn] = useState(''),
    [progress, show] = useState('');
  const picker = useRef<HTMLInputElement>(null);
  const sequence = useRef(0);
  const running = useRef<AbortController | null>(null);
  const resources = useRef(new Set<ImageBitmap>());
  const last = useRef({ key: '', time: 0 });
  const current = items.find((item) => item.id === selected);
  const busy = !!progress;
  const modal = mode === 'crop' || mode === 'pick';
  const blocked = busy || modal;
  const active = current?.history;
  const edit = active?.edit;
  useEffect(() => {
    const images = resources.current;
    return () => {
      running.current?.abort();
      for (const image of images) image.close();
      images.clear();
    };
  }, []);
  function clear() {
    say('');
    warn('');
    last.current.key = '';
  }
  function focus(id: number) {
    select(id);
    setMode('edit');
    clear();
  }
  function pickMode(value: Mode) {
    setMode(value);
    if (value === 'crop' || value === 'pick')
      picker.current?.closest('main')?.querySelector('canvas')?.scrollIntoView({ block: 'center' });
  }
  function update(patch: Partial<Settings>, group = '') {
    if (!current || running.current) return;
    const time = Date.now();
    const combine = !!group && last.current.key === group && time - last.current.time < 650;
    last.current = { key: group, time };
    setMode('edit');
    say('');
    warn('');
    store((list) =>
      list.map((item) =>
        item.id !== selected
          ? item
          : { ...item, history: change(item.history, { ...item.history.edit, ...patch }, combine) }
      )
    );
  }
  function history(forward: boolean) {
    if (blocked) return;
    focus(selected);
    store((list) =>
      list.map((item) =>
        item.id === selected ? { ...item, history: step(item.history, forward) } : item
      )
    );
  }
  function applyAll() {
    if (
      !edit ||
      !confirm('Copy these edits to every image? Each image keeps its own crop selection.')
    )
      return;
    clear();
    store((list) =>
      list.map((item) =>
        item.id === selected
          ? item
          : {
              ...item,
              history: change(item.history, {
                ...edit,
                ratio: edit.size ? edit.ratio : null,
                crop: item.history.edit.crop
              })
            }
      )
    );
    say('Settings applied. You can undo the change on each image.');
  }
  function remove(all = false) {
    if (!current || blocked) return;
    if (
      (all || current.history.past.length) &&
      !confirm(all ? 'Remove all images and their edits?' : 'Remove this image and its edits?')
    )
      return;
    const keep = items.filter((item) => !all && item !== current);
    for (const item of all ? items : [current]) {
      resources.current.delete(item.source.preview);
      item.source.preview.close();
    }
    store(keep);
    focus(keep[0]?.id ?? 0);
    if (!keep.length) {
      setOut(defaultOutput);
      setTab('Size');
    }
  }
  async function task(action: (signal: AbortSignal) => Promise<void>) {
    if (running.current || modal) return;
    const op = new AbortController();
    running.current = op;
    clear();
    show('Preparing…');
    try {
      await action(op.signal);
    } catch (err) {
      warn(
        op.signal.aborted
          ? 'Canceled.'
          : err instanceof Error
            ? err.message
            : 'Could not complete this action.'
      );
    } finally {
      running.current = null;
      show('');
    }
  }
  function load(files: File[] | null) {
    if (!files?.length && files !== null) return;
    void task(async (signal) => {
      const inputs = files ?? [await sample()];
      const added: Item[] = [],
        errors: string[] = [];
      let total = items.reduce((sum, item) => sum + item.source.file.size, 0);
      for (const [index, file] of inputs.entries()) {
        if (signal.aborted) break;
        if (added.length + items.length >= maxFiles) {
          errors.push('The queue holds 20 images.');
          break;
        }
        show('Opening ' + (index + 1) + ' of ' + inputs.length + '…');
        if (total + file.size > 100 * 1024 ** 2) {
          errors.push('The queue is limited to 100 MB.');
          continue;
        }
        try {
          const source = await prepare(file);
          if (signal.aborted) {
            source.preview.close();
            break;
          }
          resources.current.add(source.preview);
          added.push({ source, id: ++sequence.current, history: fresh() });
          total += file.size;
        } catch (e) {
          errors.push(
            file.name + ' — ' + (e instanceof Error ? e.message : 'Could not open image.')
          );
        }
      }
      if (signal.aborted) {
        for (const { source } of added) {
          source.preview.close();
          resources.current.delete(source.preview);
        }
        signal.throwIfAborted();
      }
      if (added.length) {
        store([...items, ...added]);
        focus(added[0].id);
        setTab('Size');
        if (!items.length)
          setOut({
            ...defaultOutput,
            format: added[0].source.file.type === 'image/jpeg' ? 'jpeg' : 'png'
          });
      }
      if (errors.length) warn(errors[0] + (errors.length > 1 ? ' More files were skipped.' : ''));
    });
  }
  const onPaste = useEffectEvent((event: ClipboardEvent) => {
    const files = Array.from(event.clipboardData?.files ?? []);
    if (files.some((f) => f.type.startsWith('image/')) && !blocked) {
      event.preventDefault();
      load(files);
    }
  });
  const shortcuts = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === 'Escape' && mode !== 'edit') {
      setMode('edit');
      return;
    }
    if (
      !current ||
      blocked ||
      !(event.ctrlKey || event.metaKey) ||
      event.target instanceof HTMLInputElement
    )
      return;
    const key = event.key.toLowerCase();
    if (key === 'z' || key === 'y') {
      event.preventDefault();
      history(event.shiftKey || key === 'y');
    }
  });
  useEffect(() => {
    const paste = (e: ClipboardEvent) => onPaste(e),
      keys = (e: KeyboardEvent) => shortcuts(e);
    window.addEventListener('paste', paste);
    window.addEventListener('keydown', keys);
    return () => {
      window.removeEventListener('paste', paste);
      window.removeEventListener('keydown', keys);
    };
  }, []);
  const index = current ? items.indexOf(current) : -1;
  function shift(by: number) {
    const copy = items.slice();
    const [moved] = copy.splice(index, 1);
    copy.splice(index + by, 0, moved);
    store(copy);
    clear();
  }
  function createPdf() {
    void task(async (signal) => {
      const { imagePdf } = await import('./pdf');
      const file = await imagePdf(
        items.map(({ source, history }) => ({ source, edit: history.edit })),
        signal,
        (n) => show('Rendering page ' + n + ' of ' + items.length + '…'),
        gallery,
        paper
      );
      signal.throwIfAborted();
      download('image-studio.pdf', file);
      say('Downloaded PDF · ' + bytes(file.byteLength));
    });
  }
  function copyImage() {
    if (!current) return;
    void task(async (signal) => {
      if (!navigator.clipboard?.write || !window.ClipboardItem)
        throw Error('Copy unavailable. Download the edited image instead.');
      const blob = exportFile(
        current.source,
        current.history.edit,
        { ...out, format: 'png', limit: '' },
        signal
      );
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      say('Edited image copied as PNG.');
    });
  }
  function save(batch = false, measure = false) {
    if (!current) return;
    void task(async (signal) => {
      const queue = batch ? items : [current];
      const archive: Record<string, Uint8Array> = {};
      const used = new Set<string>();
      let total = 0;
      for (const [index, item] of queue.entries()) {
        signal.throwIfAborted();
        const { source, history } = item;
        show('Encoding ' + (index + 1) + ' of ' + queue.length + '…');
        const blob = await exportFile(source, history.edit, out, signal).catch((e) => {
          throw Error(
            source.file.name + ' — ' + (e instanceof Error ? e.message : 'Could not export.')
          );
        });
        signal.throwIfAborted();
        const filename = outputName(source.file.name, out.format, used);
        total += blob.size;
        if (!batch) {
          if (!measure) download(filename, blob);
          const diff = Math.round(100 * (1 - blob.size / source.file.size));
          say(
            (measure ? 'Estimated download' : 'Downloaded ' + filename) +
              ' · ' +
              bytes(blob.size) +
              (diff ? ' · ' + Math.abs(diff) + '% ' + (diff > 0 ? 'smaller' : 'larger') : '')
          );
          return;
        }
        if (total > 100 * 1024 ** 2)
          throw Error('ZIP exceeds 100 MB. Use a smaller size or download separately.');
        archive[filename] = new Uint8Array(await blob.arrayBuffer());
      }
      signal.throwIfAborted();
      show('Preparing ZIP…');
      await zip('image-studio.zip', archive, signal);
      say('Downloaded ' + queue.length + ' images · ' + bytes(total));
    });
  }
  const props = { edit: edit ?? initial, update };
  const open = () => picker.current?.click();
  const problem = items.find((i) => !valid(dimensions(i.source, i.history.edit)));
  const invalidQueue = !!problem;
  const ready = current && edit && valid(dimensions(current.source, edit)) && validLimit(out);
  return (
    <ToolSurface className={s.shell} data-drop={hover}>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!blocked) highlight(true);
        }}
        onDragLeave={(e) => {
          if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget))
            highlight(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          highlight(false);
          if (!blocked) load(Array.from(e.dataTransfer.files));
        }}
      >
        <input
          hidden
          ref={picker}
          type='file'
          multiple
          accept={accept}
          aria-label='Open images'
          onChange={(e) => {
            load(Array.from(e.target.files ?? []));
            e.target.value = '';
          }}
        />
        <ToolHeader
          id='image'
          subtitle={
            <>
              <Icons.lock size={15} />
              Images stay in this browser
            </>
          }
        >
          {!current && (
            <div className={s.bottom}>
              <Link href='/tools/image?mode=photo'>Passport photo or signature →</Link>
            </div>
          )}
          {current && (
            <div className={s.group}>
              <button disabled={blocked} onClick={() => remove(true)}>
                Clear all
              </button>
              <button disabled={blocked || items.length >= maxFiles} onClick={open}>
                <Icons.add size={17} />
                Add images
              </button>
            </div>
          )}
        </ToolHeader>
        {progress && (
          <div className={s.notice} role='status'>
            {progress}
            <button onClick={() => running.current?.abort()}>Cancel</button>
          </div>
        )}
        {error && (
          <div className={s.notice} role='alert'>
            {error}
          </div>
        )}
        {note && (
          <div className={s.notice} role='status'>
            {note}
          </div>
        )}
        {!current || !edit || !active ? (
          <div className={s.welcome}>
            <div className={s.art}>
              <button className={s.print} disabled={busy} onClick={() => load(null)}>
                <Image
                  src='/image-studio-sample.svg'
                  width={1200}
                  height={840}
                  alt='Sunset over a mountain lake'
                  unoptimized
                  priority
                />
                <span>
                  Try a sample <Icons.arrowRight size={17} />
                </span>
              </button>
            </div>
            <div className={s.intro}>
              <h2>Drop images here</h2>
              <p>
                Crop, resize, remove a color or add a watermark. Export one image or a whole batch.
              </p>
              <button className={s.primary} disabled={busy} onClick={open}>
                <Icons.upload size={19} />
                Choose images
              </button>
              <span>or paste an image from your clipboard</span>
              <small>
                JPEG, PNG, WebP, AVIF or GIF · First frame only
                <br />
                Up to 20 images · 20 MB each · 100 MB total
              </small>
            </div>
          </div>
        ) : (
          <>
            <div className={s.workspace}>
              <div className={s.left}>
                <div className={s.viewer}>
                  <div className={s.bar}>
                    <div className={s.file}>
                      <strong title={current.source.file.name}>{current.source.file.name}</strong>
                      <small>
                        {current.source.width} × {current.source.height} ·{' '}
                        {bytes(current.source.file.size)}
                      </small>
                    </div>
                    <div className={s.group}>
                      <button
                        aria-label='Undo'
                        title='Undo'
                        disabled={blocked || !active.past.length}
                        onClick={() => history(false)}
                      >
                        <Icons.undo size={18} />
                      </button>
                      <button
                        aria-label='Redo'
                        title='Redo'
                        disabled={blocked || !active.future.length}
                        onClick={() => history(true)}
                      >
                        <Icons.redo size={18} />
                      </button>
                      <button
                        disabled={blocked}
                        aria-pressed={mode === 'before'}
                        onClick={() => setMode(mode === 'before' ? 'edit' : 'before')}
                      >
                        <Icons.eye size={16} />
                        Original
                      </button>
                    </div>
                  </div>
                  <Preview
                    key={selected + mode}
                    source={current.source}
                    edit={edit}
                    out={out}
                    mode={mode}
                    setMode={setMode}
                    update={update}
                  />
                </div>
                <div className={s.row}>
                  <div className={s.group}>
                    {items.length > 1 && (
                      <button
                        disabled={blocked || !index}
                        aria-label='Move image earlier'
                        onClick={() => shift(-1)}
                      >
                        <Icons.chevronLeft size={16} />
                      </button>
                    )}
                    <strong>
                      Image {index + 1} of {items.length}
                    </strong>
                    {items.length > 1 && (
                      <button
                        disabled={blocked || index === items.length - 1}
                        aria-label='Move image later'
                        onClick={() => shift(1)}
                      >
                        <Icons.chevronRight size={16} />
                      </button>
                    )}
                  </div>
                  <div className={s.group}>
                    <button
                      disabled={blocked || !active.past.length}
                      onClick={() => update(initial)}
                    >
                      Reset edits
                    </button>
                    <button disabled={blocked} onClick={() => remove()}>
                      <Icons.trash size={16} />
                      Remove
                    </button>
                  </div>
                </div>
                <div className={s.strip}>
                  {items.map((item) => (
                    <button
                      key={item.id}
                      title={item.source.file.name}
                      aria-label={'Select ' + item.source.file.name}
                      aria-pressed={selected === item.id}
                      disabled={blocked}
                      onClick={() => focus(item.id)}
                    >
                      <Image src={item.source.thumb} unoptimized width={64} height={54} alt='' />
                    </button>
                  ))}
                  {items.length < maxFiles && (
                    <button disabled={blocked} aria-label='Add more images' onClick={open}>
                      <Icons.add size={22} />
                    </button>
                  )}
                </div>
              </div>
              <fieldset className={s.controls} disabled={blocked}>
                <div className={s.tabs}>
                  {tabs.map((t) => (
                    <button
                      key={t}
                      aria-pressed={tab === t}
                      onClick={() => {
                        setTab(t);
                        setMode('edit');
                      }}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <div className={s.stack} key={selected}>
                  {tab === 'Size' ? (
                    <Resize {...props} source={current.source} crop={() => pickMode('crop')} />
                  ) : tab === 'Adjust' ? (
                    <Adjust {...props} pick={() => pickMode('pick')} />
                  ) : tab === 'Watermark' ? (
                    <Mark {...props} />
                  ) : (
                    <OutputSettings
                      {...props}
                      out={out}
                      set={(value) => {
                        setOut(value);
                        setMode('edit');
                        clear();
                      }}
                    />
                  )}
                </div>
                {problem && problem !== current && (
                  <button onClick={() => focus(problem.id)}>
                    Fix invalid dimensions in {problem.source.file.name}
                  </button>
                )}
                <div className={s.footer}>
                  {tab === 'Export' && (
                    <button disabled={!ready} onClick={() => save(false, true)}>
                      Check file size
                    </button>
                  )}
                  {items.length > 1 && (
                    <button disabled={!valid(dimensions(current.source, edit))} onClick={applyAll}>
                      Apply edits to all images
                    </button>
                  )}
                  <button disabled={!ready} onClick={copyImage}>
                    Copy as PNG
                  </button>
                  <button className={s.primary} disabled={!ready} onClick={() => save()}>
                    <Icons.download size={17} />
                    Download {out.format === 'webp' ? 'WebP' : out.format.toUpperCase()}
                  </button>
                  {items.length > 1 && (
                    <button disabled={!validLimit(out) || invalidQueue} onClick={() => save(true)}>
                      <Icons.fileZip size={17} />
                      Download all ({items.length}) as ZIP
                    </button>
                  )}
                </div>
                {tab === 'Export' && (
                  <div className={s.pdf}>
                    <label>
                      PDF layout
                      <select value={paper} onChange={(e) => setPaper(e.target.value)}>
                        <option value='A4'>A4 · one image</option>
                        <option value='Letter'>US Letter · one image</option>
                        {[2, 4, 6].map((n) => (
                          <option key={n} value={n}>
                            A4 contact sheet · {n} images
                          </option>
                        ))}
                      </select>
                    </label>
                    {(paper === 'A4' || paper === 'Letter') && (
                      <label className={s.check}>
                        <input
                          type='checkbox'
                          checked={gallery}
                          onChange={(e) => setGallery(e.target.checked)}
                        />
                        Gallery margins and page numbers
                      </label>
                    )}
                    <button disabled={invalidQueue} onClick={createPdf}>
                      <Icons.fileTypePdf size={17} />
                      Download PDF
                    </button>
                    <small>
                      Images follow the queue order. Pages use 92% JPEG quality and flatten
                      transparency.
                    </small>
                  </div>
                )}
              </fieldset>
            </div>
            <p className={s.hint}>
              Edits last until you reload or leave. Use Export to change file type and compression.
            </p>
          </>
        )}
      </div>
    </ToolSurface>
  );
}
