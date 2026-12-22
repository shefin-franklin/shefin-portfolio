// Inline SVG works with theme variables in the browser and explicit colours
// in the server-rendered social image. The centre stays clear for the avatar.
export function Landscape({
  className,
  colors
}: {
  className?: string;
  colors?: { sky: string; sun: string; ridge: string; hill: string; land: string };
}) {
  const { sky, sun, ridge, hill, land } = colors ?? {
    sky: 'var(--sky)',
    sun: 'var(--sun)',
    ridge: 'var(--ridge)',
    hill: 'var(--hill)',
    land: 'var(--land)'
  };
  return (
    <svg
      aria-hidden
      className={className}
      width={colors ? 1200 : 480}
      height={colors ? 400 : 160}
      viewBox='0 0 480 160'
      preserveAspectRatio='xMidYMid slice'
    >
      <rect width='480' height='160' fill={sky} />
      <circle cx='349' cy='68' r='55' fill={sun} opacity='.22' />
      <circle cx='349' cy='68' r='42' fill={sun} />
      <g stroke={sun} strokeLinecap='round' opacity='.78' fill='none'>
        <path d='M58 45h60m7 0h11M154 61h57m51-22h39m6 0h17M384 54h66' strokeWidth='2' />
        <path d='M103 40h50M179 56h17m210 4h59M20 76h76' />
      </g>
      <path
        fill={ridge}
        d='M0 76 39 57 88 92 151 52 166 61 184 50 232 85 253 73 298 98 341 68 366 81 410 47 480 96V160H0Z'
      />
      <path
        fill={sun}
        opacity='.7'
        d='M114 76 151 52l15 9 18-11 25 18-21-9-9 7 3-10-16 11-15-10-5 10-6-3ZM381 69l29-22 31 22-29-14 4 10-12-9Z'
      />
      <path
        fill={hill}
        d='M0 76Q39 78 96 103L141 84Q194 96 224 114L273 104 296 109Q338 84 389 87L439 63 480 68V160H0Z'
      />
      <path fill={sky} d='M82 115Q163 111 239 116L410 111 378 160H87Z' />
      <path
        fill={sun}
        opacity='.85'
        d='m272 117 66-1-23 2Zm-24 6 73-2-35 3Zm15 6 44-1-21 3ZM125 119h59l-30 2Zm38 6h61l-11 2Z'
      />
      <path fill={land} d='M0 90Q97 106 152 135L218 160H0ZM480 81Q434 85 377 109T257 160H480Z' />
      <g fill={land}>
        {[
          [5, 110, 1.45],
          [26, 116, 1.1],
          [47, 114, 1.6],
          [69, 128, 0.94],
          [87, 134, 1.1],
          [105, 136, 0.8],
          [122, 140, 0.62],
          [364, 127, 0.69],
          [381, 120, 0.82],
          [404, 119, 1.12],
          [421, 108, 0.82],
          [439, 111, 1.4],
          [458, 112, 1.06],
          [477, 108, 1.7]
        ].map(([x, y, k]) => (
          <path
            key={x}
            transform={'translate(' + x + ' ' + y + ') scale(' + k + ')'}
            d='M0-44 -6-29 -3-30 -10-18 -6-20 -13-7 -8-9 -15 2H15L8-9 13-7 6-20 10-18 3-30 6-29Z'
          />
        ))}
      </g>
      <g stroke={land} strokeWidth='2.1' strokeLinecap='round' fill='none'>
        <path d='M226 45q7-1 11 5 2-7 9-8M252 32q5-1 8 3 2-5 7-6M266 51q4-1 7 3 2-5 6-5' />
      </g>
    </svg>
  );
}
