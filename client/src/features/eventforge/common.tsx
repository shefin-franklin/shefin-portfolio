import { useEffect, useRef } from 'react';
import Image from 'next/image';
import { accents, type Details } from '#shared/events';
import { fetchResponse, readJson, responseError } from '@/lib/http';
import { qr } from '../studio/qr';
import s from './event.module.css';
export function when(iso: string) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}
export function price(n: number) {
  return n ? '₹' + n.toLocaleString('en-IN') : 'Free';
}
export async function request<T>(
  path: string,
  member?: string,
  body?: object,
  signal?: AbortSignal
) {
  const response = await fetchResponse(
    '/api/events/' + path + (member ? (path.includes('?') ? '&' : '?') + 'member=' + member : ''),
    {
      cache: 'no-store',
      signal,
      ...(body && {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      })
    }
  );
  if (!response.ok) throw await responseError(response);
  return readJson<T>(response);
}
export type Result = { id?: string; message: string; url?: string };
export type Act = (data: object) => Promise<Result>;
export function Cover({ details: d }: { details: Details }) {
  return (
    <div className={s.cover} style={{ backgroundColor: accents[d.theme] }}>
      {d.banner ? (
        <Image src={d.banner} alt='' unoptimized width={960} height={320} />
      ) : (
        <>
          <div className={s.rings} />
          <div className={s.star} />
          <strong>{d.host || 'EventForge'}</strong>
        </>
      )}
    </div>
  );
}
export function Code({ text }: { text: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    canvas?.getContext('2d')?.drawImage(qr(text, 600), 0, 0);
  }, [text]);
  return <canvas ref={ref} width={600} height={600} className={s.code} aria-label='QR code' />;
}
