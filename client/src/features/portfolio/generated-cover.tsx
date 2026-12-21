import { useId } from 'react';
import type { Entry } from './entries';

type Design = Extract<
  Entry['cover'],
  'orbit' | 'tiles' | 'waves' | 'cloud' | 'database' | 'network'
>;
const ink = '#232339';
const cream = '#fff3d5';
const palettes = [
  ['#f6ba97', '#e96145', '#6051ac'],
  ['#a3dbcb', '#228a81', '#f47a54'],
  ['#c8bef5', '#6b55af', '#ef8467'],
  ['#ffdc83', '#df6849', '#39857d'],
  ['#accef5', '#5771c5', '#fa855b'],
  ['#f4c5db', '#bd4073', '#348c99']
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
      {(design === 'network' || design === 'database' || design === 'cloud') && (
        <g stroke={ink} strokeWidth='2.6' strokeLinejoin='round' strokeLinecap='round'>
          <path
            d='M41 50h18m-9-9v18m226 62h14m-7-7v14M84 139h10m-5-5v10m143-117h10m-5-5v10'
            fill='none'
          />
          {design === 'network' && (
            <>
              {Array.from({ length: 6 }, (_, i) => {
                const angle = ((i * 60 + tilt) * Math.PI) / 180;
                const x = 160 + Math.cos(angle) * 106,
                  y = 90 + Math.sin(angle) * 63;
                return (
                  <g key={i}>
                    <path d={`M160 90H${(160 + x) / 2}L${x} ${y}`} fill='none' />
                    <circle cx={x} cy={y} r='12' fill={i % 2 ? accent : cream} />
                  </g>
                );
              })}
              <rect x='122' y='52' width='84' height='84' rx='16' fill={ink} />
              <rect x='118' y='48' width='84' height='84' rx='16' fill={primary} />
              <path
                d='M160 58Q164 86 191 90Q164 94 160 122Q156 94 129 90Q156 86 160 58Z'
                fill={cream}
              />
            </>
          )}
          {design === 'database' && (
            <g transform={`rotate(${tilt / 4} 160 90)`}>
              {[accent, cream, primary].map((fill, i) => (
                <g key={i} transform={`translate(0 ${100 - i * 33})`}>
                  <path d='M99 0v35a61 18 0 0 0 122 0V0Z' fill={ink} />
                  <path d='M94 0v32a61 18 0 0 0 122 0V0Z' fill={fill} />
                  <ellipse cx='155' cy='0' rx='61' ry='18' fill={cream} />
                  <circle cx='115' cy='25' r='4' fill={ink} />
                  <path d='M177 30l20 -4' />
                </g>
              ))}
              <circle cx='216' cy='116' r='28' fill={accent} />
              <path d='M204 116l9 9 16-19' strokeWidth='5' fill='none' />
            </g>
          )}
          {design === 'cloud' && (
            <>
              <path d='M120 100v38H66m134-38v38h54M160 110v43' fill='none' />
              {[66, 160, 254].map((x, i) => (
                <circle
                  key={x}
                  cx={x}
                  cy={i === 1 ? 153 : 138}
                  r='9'
                  fill={i === 1 ? primary : accent}
                />
              ))}
              {[5, 0].map((d) => (
                <path
                  key={d}
                  transform={`translate(${d} ${d})`}
                  d='M99 115a31 31 0 1 1 10-60a48 48 0 0 1 93 6a28 28 0 1 1 10 54Z'
                  fill={d ? ink : cream}
                />
              ))}
              <path d='M148 96V72h-18l30-31 30 31h-18v24Z' fill={primary} />
            </>
          )}
        </g>
      )}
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
