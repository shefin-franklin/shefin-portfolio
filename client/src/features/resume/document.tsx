'use client';
import { useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ToolSurface } from '@/features/tools/surface';
import Image from 'next/image';
import { Icons } from '@/components/icons';
import { resumeIssue, type Resume } from '#shared/resume';
import { browserLayout, family, height, width } from './layout';
import { resumeText } from './model';
import { download, toBlob, surface } from '../studio/files';
import s from './resume.module.css';

const units = (size: number) => (size / width) * 100 + 'cqw';
const subscribe = () => () => {};
export function Preview({
  doc,
  example = false,
  load,
  shared = false
}: {
  doc: Resume;
  example?: boolean;
  load?: () => void;
  shared?: boolean;
}) {
  const mounted = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
  const pages = useMemo(() => (mounted ? browserLayout(doc) : []), [mounted, doc]);
  const [zoom, setZoom] = useState(false);

  return (
    <div className={s.viewer} data-zoom={zoom} data-public={shared}>
      <div className={s.viewerBar}>
        <strong>{example ? 'Sample resume' : shared ? 'Shared resume' : 'Live preview'}</strong>
        <span>
          {pages.length || 1} {pages.length > 1 ? 'pages' : 'page'} · A4
        </span>
        {example && (
          <button className={s.link} onClick={load}>
            Use sample
          </button>
        )}
        <button
          title={zoom ? 'Fit page' : 'Enlarge preview'}
          aria-label={zoom ? 'Fit page' : 'Enlarge preview'}
          onClick={() => setZoom(!zoom)}
        >
          {zoom ? <Icons.minus size={16} /> : <Icons.add size={16} />}
        </button>
      </div>
      <div className={s.sheets} aria-label='Resume pages'>
        {pages.map((lines, i) => (
          <div
            key={i}
            className={s.paper}
            style={{ fontFamily: family(doc), aspectRatio: width + '/' + height }}
          >
            {doc.photo && !i && (
              <Image
                src={doc.photo}
                unoptimized
                alt='Portrait'
                width={66}
                height={66}
                style={{
                  width: units(66),
                  height: units(66),
                  position: 'absolute',
                  objectFit: 'cover',
                  top: units((doc.template === 'Compact' ? 32 : 43) + 10),
                  right: units(doc.template === 'Compact' ? 32 : 43)
                }}
              />
            )}
            {lines.map(({ text, x, y, bold, size, color, rule, thickness, href }, j) => {
              const style = {
                left: units(x),
                top: units(y),
                color,
                fontWeight: bold ? 700 : 400,
                fontSize: units(size)
              };
              if (rule)
                return (
                  <i
                    key={j}
                    style={{
                      ...style,
                      width: units(rule),
                      height: units(thickness ?? 0.65),
                      background: color
                    }}
                  />
                );
              return href ? (
                <a key={j} href={href} target='_blank' rel='noreferrer' style={style}>
                  {text}
                </a>
              ) : (
                <span key={j} style={style}>
                  {text}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
async function portrait(src: string) {
  const img = new window.Image();
  img.crossOrigin = 'anonymous';
  img.src = src;
  await img.decode();
  const canvas = surface(240, 240);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, 240, 240);
  ctx.drawImage(img, 0, 0, 240, 240);
  return new Uint8Array(await (await toBlob(canvas, 'image/jpeg', 0.92)).arrayBuffer());
}
export function fileName(doc: Resume) {
  return (doc.name.trim().replace(/[^\p{L}\p{N}]+/gu, '-') || 'ResumeForge') + '-resume';
}

export function Export({ doc }: { doc: Resume }) {
  const [failure, report] = useState<{ doc: Resume; message: string }>(),
    [busy, setBusy] = useState(false);
  const error = failure?.doc === doc ? failure.message : '';
  const setError = (message: string) => report({ doc, message });
  async function save() {
    const issue = resumeIssue(doc);
    if (issue) {
      setError(issue);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { buildPdf } = await import('./pdf');
      const image = doc.photo ? await portrait(doc.photo) : undefined;
      const data = await buildPdf(doc, browserLayout(doc), image);
      download(fileName(doc) + '.pdf', data);
    } catch {
      setError(
        'Could not embed a character or photo. Use Print and choose Save as PDF to preserve browser fonts and images.'
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        title='Print or save as PDF with system fonts'
        onClick={() => {
          const issue = resumeIssue(doc);
          if (issue) setError(issue);
          else window.print();
        }}
      >
        Print
      </button>
      <button className={s.primary} onClick={save} disabled={busy}>
        <Icons.download size={17} />
        {busy ? 'Preparing…' : 'Download PDF'}
      </button>
      {error && (
        <span role='alert' className={s.error}>
          {error}
        </span>
      )}
    </>
  );
}

export function PublicResume({ doc }: { doc: Resume }) {
  return (
    <ToolSurface className={s.shell}>
      <div className={s.toolbar}>
        <h1>{doc.name}</h1>
        <div className={s.buttons}>
          <Export doc={doc} />
        </div>
      </div>
      <Preview doc={doc} shared />
      <Link href='/tools/resume' className={s.link}>
        Build your own with ResumeForge →
      </Link>
    </ToolSurface>
  );
}
export function downloadText(doc: Resume) {
  download(
    fileName(doc) + '.txt',
    new Blob([resumeText(doc)], { type: 'text/plain;charset=utf-8' })
  );
}
