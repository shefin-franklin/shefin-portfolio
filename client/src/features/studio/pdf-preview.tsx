import { useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import s from './studio.module.css';

export function PdfPreview({ file }: { file: File }) {
  const [doc, setDoc] = useState<PDFDocumentProxy>();
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  useEffect(() => {
    let closed = false;
    let task: PDFDocumentProxy['loadingTask'] | undefined;
    async function open() {
      const { openPdf } = await import('./pdf-reader');
      if (closed) return;
      const bytes = await file.arrayBuffer();
      if (closed) return;
      task = openPdf(bytes);
      const pdf = await task.promise;
      if (closed) return;
      if (!pdf.numPages || pdf.numPages > 300) {
        setError('Choose a PDF with 1–300 pages.');
        await task.destroy();
        task = undefined;
        return;
      }
      setDoc(pdf);
    }
    void open().catch(() => {
      if (!closed) setError('Unable to preview this file. Choose a valid, unlocked PDF.');
    });
    return () => {
      closed = true;
      void task?.destroy().catch(() => {});
    };
  }, [file]);
  if (error)
    return (
      <p role='alert' className={s.error}>
        {error}
      </p>
    );
  if (!doc) return <p role='status'>Opening PDF…</p>;
  return (
    <div className={s.stack}>
      <strong>Original · {file.name}</strong>
      <div className={s.row}>
        <button type='button' disabled={page === 1} onClick={() => setPage(page - 1)}>
          Previous
        </button>
        <span role='status'>
          Page {page} of {doc.numPages}
        </span>
        <button type='button' disabled={page === doc.numPages} onClick={() => setPage(page + 1)}>
          Next
        </button>
      </div>
      <div className={s.preview}>
        <PreviewPage key={page} doc={doc} page={page} />
      </div>
    </div>
  );
}

// Each navigation owns its canvas, so a cancelled render cannot paint over its successor.
function PreviewPage({ doc, page }: { doc: PDFDocumentProxy; page: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading');
  useEffect(() => {
    const canvas = ref.current!;
    let closed = false;
    let render: RenderTask | undefined;
    async function draw() {
      const source = await doc.getPage(page);
      if (closed) return;
      try {
        const { width, height } = source.getViewport({ scale: 1 });
        const viewport = source.getViewport({ scale: Math.min(2, 1100 / Math.max(width, height)) });
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        render = source.render({ canvas, viewport });
        await render.promise;
        if (!closed) setStatus('ready');
      } finally {
        source.cleanup();
      }
    }
    void draw().catch(() => {
      if (!closed) setStatus('error');
    });
    return () => {
      closed = true;
      render?.cancel();
      canvas.width = 0;
    };
  }, [doc, page]);
  return (
    <>
      {status === 'loading' && <p role='status'>Rendering page…</p>}
      {status === 'error' && <p role='alert'>Unable to render this page.</p>}
      <canvas
        ref={ref}
        className={s.photo}
        hidden={status !== 'ready'}
        aria-label={'Original PDF page ' + page}
      />
    </>
  );
}
