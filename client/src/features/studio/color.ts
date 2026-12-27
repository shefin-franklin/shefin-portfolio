export function hex(input: string) {
  const value = input.trim().replace(/^#/, '').toUpperCase();
  if (!/^(?:[0-9A-F]{3}|[0-9A-F]{6})$/.test(value)) return null;
  return '#' + (value.length === 3 ? [...value].map((c) => c + c).join('') : value);
}
const channels = (color: string) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
function luminance(color: string) {
  const [r, g, b] = channels(color).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function ratio(a: string, b: string) {
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
// Try equal steps towards black and white. A given background may never support AAA.
export function suggest(foreground: string, background: string, target: number) {
  const rgb = channels(foreground);
  for (let step = 0; step <= 255; step++) {
    for (const end of [0, 255]) {
      const color =
        '#' +
        rgb
          .map((v) =>
            Math.round(v + ((end - v) * step) / 255)
              .toString(16)
              .padStart(2, '0')
          )
          .join('')
          .toUpperCase();
      if (ratio(color, background) >= target) return color;
    }
  }
  return null;
}
