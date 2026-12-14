import { useId } from 'react';
import type { Entry } from './entries';

type Design = Extract<Entry['cover'], 'orbit' | 'tiles' | 'waves'>;
const ink = '#232339';
const cream = '#fff3d5';
const palettes = [
  ['#f6ba97', '#e96145', '#6051ac'],
  ['#a3dbcb', '#228a81', '#f47a54'],
  ['#c8bef5', '#6b55af', '#ef8467'],
  ['#ffdc83', '#df6849', '#39857d']
];

export function GeneratedCover({ design, seed }: { design: Design; seed: number }) {
  const id = useId();
  const [paper, primary, accent] = palettes[seed % palettes.length];
  const tilt = ((seed >>> 4) % 40) - 20;
  return (
    <svg aria-hidden viewBox='0 0 320 180' style={{ backgroundColor: paper }}>
      <defs>
        <clipPath id={id}>
          <rect x='64' y='18' width='192' height='144' rx='12' />
        </clipPath>
      </defs>
      {design === 'orbit' && (
        <g transform={`rotate(${tilt} 160 90)`} stroke={ink} strokeWidth='2.5'>
          <circle cx='160' cy='90' r='56' fill={ink} />
          <circle cx='156' cy='85' r='56' fill={primary} />
          <path
            d='M117 81q6-27 31-34'
            stroke={cream}
            strokeWidth='7'
            strokeLinecap='round'
            fill='none'
          />
          <ellipse cx='160' cy='90' rx='124' ry='23' transform='rotate(-19 160 90)' fill='none' />
          <circle cx='62' cy='105' r='14' fill={cream} />
          <circle cx='239' cy='46' r='19' fill={accent} />
          <path d='M78 35v24m-12-12h24m150 67v32m-16-16h32' strokeWidth='4' strokeLinecap='round' />
        </g>
      )}
      {design === 'tiles' && (
        <g clipPath={`url(#${id})`}>
          {Array.from({ length: 12 }, (_, i) => {
            const index = (seed >>> (i * 2)) & 3;
            const colours = [primary, accent, cream, ink];
            return (
              <g
                key={i}
                transform={`translate(${64 + (i % 4) * 48} ${18 + Math.floor(i / 4) * 48}) rotate(${index * 90} 24 24)`}
              >
                <rect width='49' height='49' fill={colours[index]} />
                {i % 3 === 0 ? (
                  <circle cx='24' cy='24' r='16' fill={colours[(index + 2) % 4]} />
                ) : (
                  <path d='M0 0H48A48 48 0 0 1 0 48Z' fill={colours[(index + 1) % 4]} />
                )}
              </g>
            );
          })}
        </g>
      )}
      {design === 'waves' && (
        <g stroke={ink} strokeWidth='2.5'>
          <circle cx={160 + tilt * 2} cy='61' r='39' fill={cream} />
          {[accent, primary, cream, ink].map((fill, i) => {
            const y = 82 + 17 * i,
              bend = 24 + ((seed >>> (i * 4)) & 15);
            return (
              <path
                key={i}
                fill={fill}
                d={`M22 ${y}q46 ${-bend} 92 0t92 0t92 0v14q-46 ${bend} -92 0t-92 0t-92 0Z`}
              />
            );
          })}
        </g>
      )}
    </svg>
  );
}
