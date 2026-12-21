// Keep the illustration inks consistent across light and dark themes.
const art = {
  paper: '#fff3d8',
  ink: '#392920',
  guide: '#bacbcb',
  shadow: '#172331',
  cream: '#fff0cc',
  spark: '#fcedcc',
  sun: '#ffe1a1'
};

function Swatches() {
  const strips = ['#7994b1', '#89b5a3', '#e2c478', '#ed9566', '#d46656'];
  return (
    <g transform='translate(125 154)'>
      {strips.map((color, i) => (
        <g key={color} transform={`rotate(${76 - i * 26})`}>
          <rect
            x='-26'
            y='-127'
            width='52'
            height='150'
            rx='7'
            fill={art.paper}
            stroke={art.ink}
            strokeWidth='3'
          />
          {[1, 0.76, 0.46].map((opacity, j) => (
            <rect
              key={opacity}
              x='-20'
              y={-120 + j * 33}
              width='40'
              height='30'
              fill={color}
              opacity={opacity}
            />
          ))}
          <circle r='6' fill={art.ink} />
        </g>
      ))}
    </g>
  );
}

function Links() {
  return (
    <g transform='rotate(-32 160 100)' fill='none' strokeLinecap='round'>
      <path d='M0 100H320' stroke={art.guide} strokeDasharray='5 8' />
      {[6, 0].map((dy) => (
        <g key={dy} transform={`translate(0 ${dy})`}>
          {[66, 152].map((x, i) => (
            <rect
              key={x}
              x={x}
              y='68'
              width='102'
              height='64'
              rx='32'
              stroke={dy ? '#121d29' : i ? '#ffb577' : '#ace0d2'}
              strokeWidth='18'
            />
          ))}
          <path d='M124 100h72' stroke={art.shadow} strokeWidth='27' />
          <path d='M124 100h72' stroke={art.cream} strokeWidth='15' />
        </g>
      ))}
      <path
        d='M160 42V24m-18 21-9-12m45 12 9-12M160 158v18m-18-21-9 12m45-12 9 12'
        stroke={art.spark}
        strokeWidth='4'
      />
    </g>
  );
}

function Landscape({ seed }: { seed: number }) {
  return (
    <>
      <circle cx={70 + (seed % 180)} cy={60 + (seed % 32)} r='39' fill={art.sun} />
      {[0, 1, 2, 3].map((layer) => {
        const y = 96 + layer * 26;
        const bend = 26 + ((seed >> (layer * 5)) & 31);
        return (
          <path
            key={layer}
            fill={['#e4a16b', '#c97058', '#69445a', '#242539'][layer]}
            d={`M0 ${y} q80 ${layer % 2 ? bend : -bend} 160 0 t160 0 V200H0Z`}
          />
        );
      })}
    </>
  );
}

export function PostCover({
  kind,
  slug
}: {
  kind: 'palette' | 'links' | 'landscape';
  slug: string;
}) {
  const seed = Array.from(slug).reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 0);
  return (
    <svg
      aria-hidden
      viewBox='0 0 320 200'
      preserveAspectRatio={kind === 'landscape' ? 'xMidYMid slice' : 'xMidYMid meet'}
      style={{
        backgroundColor:
          kind === 'palette'
            ? '#edcfa2'
            : kind === 'links'
              ? '#304659'
              : `hsl(${seed % 360} 35% 62%)`
      }}
    >
      {kind === 'palette' ? <Swatches /> : kind === 'links' ? <Links /> : <Landscape seed={seed} />}
    </svg>
  );
}
