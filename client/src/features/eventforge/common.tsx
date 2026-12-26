import { useEffect, useRef, type CSSProperties } from 'react';
import { IconClock, IconMapPin, IconTicket } from '@tabler/icons-react';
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

const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'long' });
const day = new Intl.DateTimeFormat('en-GB', { day: '2-digit' });
const monthYear = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric' });
// The linework is shared by every generated cover. The organizer's image
// takes its place entirely when supplied.
const waves = (
  <svg className={s.waves} viewBox='0 0 600 200' fill='none' stroke='currentColor' aria-hidden>
    {Array.from({ length: 34 }, (_, i) => (
      <path
        key={i}
        d={`M ${132 + i * 5} 214 C ${274 + i * 3} ${214 - i * 8}, ${355 + i * 4} ${-150 + i * 13}, 538 ${70 - i * 3}`}
      />
    ))}
  </svg>
);

export function Cover({ details: d }: { details: Details }) {
  if (d.banner)
    return (
      <div className={s.cover}>
        <Image src={d.banner} alt='' unoptimized width={960} height={320} />
      </div>
    );
  const start = d.start ? new Date(d.start) : null;
  return (
    <div className={s.cover} style={{ '--brand-ink': accents[d.theme] } as CSSProperties}>
      {waves}
      {start ? (
        <time dateTime={d.start} className={s.coverDate}>
          <span>{weekday.format(start)}</span>
          <b>{day.format(start)}</b>
          <span>{monthYear.format(start)}</span>
        </time>
      ) : (
        <span className={s.undated}>Date to come</span>
      )}
      <div className={s.stub} aria-hidden>
        <IconTicket stroke={1.6} />
        EventForge
      </div>
    </div>
  );
}

export function EventCardContent({
  details: d,
  preview = false
}: {
  details: Details;
  preview?: boolean;
}) {
  const Heading = preview ? 'h2' : 'h3';
  const start = d.start ? new Date(d.start) : null;
  return (
    <>
      <Cover details={d} />
      <div className={s.inner}>
        <div className={s.row}>
          <span className={s.tag}>{d.category}</span>
          <strong className={s.fee}>{price(d.price)}</strong>
        </div>
        <div>
          <Heading>{d.title.trim() || 'Your event title'}</Heading>
          <p className={s.byline}>Hosted by {d.host.trim() || 'your organization'}</p>
        </div>
        <div className={s.facts}>
          <p>
            <IconClock size={16} />
            {start
              ? d.banner
                ? when(d.start)
                : start.toLocaleTimeString(undefined, { timeStyle: 'short' })
              : 'Start time to come'}
          </p>
          <p>
            <IconMapPin size={16} />
            {d.venue.trim() || 'Venue to come'}
          </p>
          {d.numbered && (
            <p>
              <IconTicket size={16} />
              Numbered seats
            </p>
          )}
        </div>
      </div>
    </>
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
