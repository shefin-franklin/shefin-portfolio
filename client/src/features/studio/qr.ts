import { encode } from 'uqr';
import { surface } from './files';
export function qr(value: string, width: number) {
  const { data, size } = encode(value, { border: 4, ecc: 'M' });
  const unit = Math.floor(width / size);
  const offset = Math.floor((width - unit * size) / 2);
  const canvas = surface(width, width);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, width, width);
  ctx.fillStyle = 'black';
  data.forEach((row, y) =>
    row.forEach((bit, x) => {
      if (bit) ctx.fillRect(offset + x * unit, offset + y * unit, unit, unit);
    })
  );
  return canvas;
}
