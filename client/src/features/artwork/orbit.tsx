// CSS variables in the browser, concrete palette values when rendered by next/og.
export function Orbit({
  colors
}: {
  colors?: { sky: string; sun: string; hill: string; land: string; ridge: string };
}) {
  const { sky, sun, hill, land, ridge } = colors ?? {
    sky: 'var(--sky)',
    sun: 'var(--sun)',
    hill: 'var(--hill)',
    ridge: 'var(--ridge)',
    land: 'var(--land)'
  };
  return (
    <svg
      width={colors ? 1200 : 480}
      height={colors ? 400 : 160}
      viewBox='0 0 480 160'
      preserveAspectRatio='xMidYMid slice'
      aria-hidden
    >
      <rect width='480' height='160' fill={land} />
      <path
        d='M-8 132Q172 -8 520 68M-9 152Q232 29 500 91M125 165Q365 24 506 25'
        fill='none'
        stroke={sky}
        strokeWidth='.75'
        opacity='.35'
      />
      <circle cx='342' cy='72' r='65' fill={sky} opacity='.08' />
      <circle cx='342' cy='72' r='49' fill={sun} />
      <path d='M295 87Q338 95 382 44A49 49 0 0 1 295 87' fill={ridge} />
      <g fill='none' stroke={sky} strokeLinecap='round'>
        <path d='M294 77C204 151 476 21 386 50' strokeWidth='7' />
        <path d='M294 70C167 171 512 1 381 42' strokeWidth='1.5' />
        <path d='M153 48l40-21m-17 21 13-7m206 57 28-15' strokeWidth='2' />
      </g>
      <g fill={sun}>
        {[
          [55, 46, 6],
          [86, 80, 3],
          [123, 25, 3],
          [206, 76, 5],
          [265, 39, 2],
          [432, 27, 5],
          [451, 87, 3]
        ].map(([x, y, r]) => (
          <path
            key={x}
            transform={'translate(' + x + ' ' + y + ') scale(' + r / 6 + ')'}
            d='M0-10Q1-1 8 0 1 1 0 10 -1 1-8 0-1-1 0-10'
          />
        ))}
        {[
          [22, 17],
          [94, 17],
          [33, 66],
          [129, 65],
          [188, 65],
          [235, 33],
          [276, 83],
          [257, 12],
          [388, 12],
          [416, 68],
          [464, 38],
          [162, 9],
          [64, 94],
          [235, 90],
          [217, 21]
        ].map(([x, y]) => (
          <circle key={x + '-' + y} cx={x} cy={y} r='1.3' />
        ))}
      </g>
      <circle cx='118' cy='82' r='11' fill={sky} />
      <path d='M0 98Q79 88 166 130T345 140Q427 96 480 90V160H0Z' fill={hill} />
      <path d='M0 75Q64 92 131 141T340 149Q432 147 480 102V160H0Z' fill={sky} />
      <path d='M0 98Q72 123 102 160H0ZM480 127Q436 149 378 160H480Z' fill={ridge} />
    </svg>
  );
}
