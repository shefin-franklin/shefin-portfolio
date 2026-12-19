// The same cream paper, ink outlines and accent colours as the project covers.
const ink = '#22232c';
const paper = '#fff7e4';
export function LinkArt({ width }: { width?: number } = {}) {
  return (
    <svg
      viewBox='0 0 360 180'
      width={width ?? '100%'}
      height={width ? width / 2 : undefined}
      aria-hidden='true'
      fill='none'
      stroke={ink}
      strokeWidth='3.6'
      strokeLinecap='round'
      strokeLinejoin='round'
    >
      <path d='M55 59h18m-9-9v18m225 55h16m-8-8v16M264 27h11m-5-6v12M80 140h11m-5-5v10' />
      <g transform='translate(180 88) rotate(-27)'>
        {[6, 0].map((offset) => (
          <g key={offset} transform={'translate(0 ' + offset + ')'}>
            {[-100, 0].map((x, i) => (
              <path
                key={x}
                transform={'translate(' + x + ' 0)'}
                fillRule='evenodd'
                fill={offset ? ink : i ? '#ff926e' : '#b0a7f5'}
                d='M36 -36h40a36 36 0 0 1 0 72H36a36 36 0 0 1 0-72ZM36 -17h40a17 17 0 0 1 0 34H36a17 17 0 0 1 0-34Z'
              />
            ))}
            <rect x='-36' y='-10' width='84' height='20' rx='10' fill={offset ? ink : paper} />
          </g>
        ))}
        <path d='M-82 -15q6-11 18-11h21M30 -25h36' stroke={paper} strokeWidth='4' />
      </g>
      <path d='m231 92 51 23-20 5 14 19-11 8-15-20-11 17Z' fill={paper} />
      <path d='M119 44l-6-14m-6 24-15-6m43-9 2-11' />
    </svg>
  );
}
