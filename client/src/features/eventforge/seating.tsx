import { freeSeat, seatLabel, rowSize } from '#shared/events';
import s from './event.module.css';

export function Seating({
  capacity,
  taken,
  paid,
  selected,
  limit,
  select
}: {
  capacity: number;
  taken: Set<number>;
  paid: boolean;
  selected: number[];
  limit: number;
  select: (n: number) => void;
}) {
  const first = freeSeat(capacity, new Set([...taken, ...selected]));
  return (
    <div className={s.stack}>
      <div className={s.row}>
        <h3>{limit === 1 ? 'Choose a seat' : 'Choose seats · ' + selected.length + '/' + limit}</h3>
        <button
          type='button'
          disabled={!first || selected.length >= limit}
          onClick={() => first && select(first)}
        >
          First available
        </button>
      </div>
      <small>
        Front of venue ·{' '}
        {limit > 1
          ? 'Select again to remove a seat. Groups enter together on one QR code.'
          : 'One seat per booking.'}
      </small>
      <div className={s.seatMap} role='group' aria-label='Choose a seat'>
        {Array.from({ length: Math.ceil(capacity / rowSize) }, (_, row) => {
          const start = row * rowSize + 1;
          return (
            <div className={s.seatRow} key={start}>
              <b>{seatLabel(start).slice(0, -1)}</b>
              {Array.from({ length: Math.min(rowSize, capacity - start + 1) }, (_, i) => {
                const n = start + i;
                return (
                  <button
                    type='button'
                    key={n}
                    data-taken={taken.has(n)}
                    disabled={
                      taken.has(n) ||
                      (limit > 1 && selected.length >= limit && !selected.includes(n))
                    }
                    aria-label={'Seat ' + seatLabel(n)}
                    aria-pressed={selected.includes(n)}
                    onClick={() => select(n)}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
      <small>
        {paid
          ? 'Submitting holds your seats for 30 minutes. Pay to confirm.'
          : 'Submit to confirm your selection.'}
      </small>
    </div>
  );
}
