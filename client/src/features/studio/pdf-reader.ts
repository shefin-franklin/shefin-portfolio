import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist';

GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export function openPdf(bytes: ArrayBuffer) {
  return getDocument({ data: bytes, isEvalSupported: false, useWasm: false });
}
