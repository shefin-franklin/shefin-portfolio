import { encode, QrCodeDataType } from 'uqr';

export const patterns = ['Square', 'Rounded', 'Dots', 'Diamond'] as const;
export const corners = ['Square', 'Rounded', 'Circle'] as const;
export type Design = {
  ink: string;
  paper: string;
  pattern: (typeof patterns)[number];
  corner: (typeof corners)[number];
  margin: number;
  level: 'M' | 'Q' | 'H';
  logo: string;
  logoSize: number;
};
export const defaults: Design = {
  ink: '#151515',
  paper: '#FFFFFF',
  pattern: 'Rounded',
  corner: 'Rounded',
  margin: 4,
  level: 'Q',
  logo: '',
  logoSize: 18
};

function luminance(color: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(color.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}

export function contrast({ ink, paper }: Design) {
  return (luminance(paper) + 0.05) / (luminance(ink) + 0.05);
}

const rect = (x: number, y: number, width: number, rx: number, fill: string) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${width}" rx="${rx}" fill="${fill}"/>`;

// Draw the finder rings separately. Leave timing and alignment modules square.
export function renderSvg(value: string, design: Design, pixels = 1024) {
  const { ink, paper, pattern, corner, margin, logo, logoSize } = design;
  if (
    ![ink, paper].every((color) => /^#[\da-f]{6}$/i.test(color)) ||
    (logo && !/^data:image\/png;base64,[\w+/]+=*$/.test(logo))
  )
    throw Error('Invalid artwork.');
  if (value.length > 3000) throw Error('Shorten the content to fit a QR code.');
  let code;
  try {
    code = encode(value, { border: 0, ecc: logo ? 'H' : design.level });
  } catch {
    throw Error('Too much data. Shorten the content or reduce error correction.');
  }
  const { data, types, size } = code;
  const side = size + margin * 2;
  const radius = corner === 'Rounded' ? 2 : corner === 'Circle' ? 3.5 : 0;
  const eyes = [
    [0, 0],
    [0, size - 7],
    [size - 7, 0]
  ]
    .map(
      ([x, y]) =>
        rect(x, y, 7, radius, ink) +
        rect(x + 1, y + 1, 5, Math.max(0, radius - 0.8), paper) +
        rect(x + 2, y + 2, 3, radius / 2, ink)
    )
    .join('');
  const path: string[] = [];
  data.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (!dark || types[y][x] === QrCodeDataType.Position) return;
      const shape = types[y][x] === QrCodeDataType.Data ? pattern : 'Square';
      if (shape === 'Dots') path.push(`M${x}.5 ${y}a.5.5 0 1 0 0 1a.5.5 0 1 0 0-1Z`);
      else if (shape === 'Diamond') path.push(`M${x}.5 ${y}l.5.5-.5.5-.5-.5Z`);
      else if (shape === 'Rounded') {
        // Only round exposed corners so adjacent modules stay connected.
        const l = !row[x - 1],
          r = !row[x + 1],
          t = !data[y - 1]?.[x],
          b = !data[y + 1]?.[x];
        const tl = t && l,
          tr = t && r,
          br = b && r,
          bl = b && l;
        path.push(
          `M${x + 0.5} ${y}`,
          tr ? 'h.15q.35 0 .35.35' : 'h.5',
          br ? `V${y + 0.65}q0 .35-.35.35` : `V${y + 1}`,
          bl ? `H${x + 0.35}q-.35 0-.35-.35` : `H${x}`,
          tl ? `V${y + 0.35}q0-.35.35-.35` : `V${y}`,
          'Z'
        );
      } else path.push(`M${x} ${y}h1v1h-1Z`);
    })
  );
  const width = (size * logoSize) / 100;
  const start = (size - width) / 2;
  const badge = logo
    ? rect(start - 1, start - 1, width + 2, 1, paper) +
      `<image x="${start}" y="${start}" width="${width}" height="${width}" xlink:href="${logo}"/>`
    : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${pixels}" height="${pixels}" viewBox="-${margin} -${margin} ${side} ${side}">${rect(-margin, -margin, side, 0, paper)}<path d="${path.join('')}" fill="${ink}"/>${eyes}${badge}</svg>`;
  return { svg, side };
}

export function graphic(value: string, design: Design) {
  const { svg } = renderSvg(value, design);
  return { svg, src: 'data:image/svg+xml;base64,' + btoa(svg) };
}
