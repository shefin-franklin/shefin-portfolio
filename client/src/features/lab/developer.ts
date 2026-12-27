import { calc, n, pos, tool, text, choice, check, results } from './core.ts';
const json = text('JSON', '{"name":"Maya","active":true,"roles":["editor","reader"]}');
const sample = text('Text', 'Hello, Kochi!');
const address = text('Absolute URL', 'https://example.org/tools?tag=design&sort=new#intro');
function parse(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    throw Error('Invalid JSON. Check commas, braces and double quotes.');
  }
}
function url(s: string) {
  const u = new URL(s);
  check(['http:', 'https:'].includes(u.protocol), 'Enter an HTTP or HTTPS URL.');
  return u;
}
export const developer = {
  'json-format': tool(
    'JSON formatter',
    'Format or compact JSON using JavaScript number precision.',
    [json, choice('Indent', ['2 spaces', '4 spaces', 'Compact'])],
    ([s, k]) => JSON.stringify(parse(s), null, k === 'Compact' ? 0 : parseInt(k, 10))
  ),
  'json-path': tool(
    'JSON pointer lookup',
    'Read a nested field with an RFC 6901 pointer.',
    [json, text('Pointer', '/roles/0')],
    ([s, path]) => {
      check(path.startsWith('/'), 'Begin the pointer with a slash.');
      let v = parse(s);
      for (const raw of path.slice(1).split('/')) {
        check(!/~(?![01])/.test(raw), 'Invalid escape in pointer.');
        const k = raw.replaceAll('~1', '/').replaceAll('~0', '~');
        check(
          v &&
            typeof v === 'object' &&
            Object.hasOwn(v, k) &&
            (!Array.isArray(v) || /^(0|[1-9]\d*)$/.test(k)),
          'Path not found.'
        );
        v = (v as Record<string, unknown>)[k];
      }
      return JSON.stringify(v, null, 2);
    }
  ),
  'url-inspector': tool(
    'URL inspector',
    'Separate a web address into components without visiting it.',
    [address],
    ([s]) => {
      const u = url(s);
      return results({
        Origin: u.origin,
        Host: u.hostname,
        Path: u.pathname,
        Query: u.search,
        Fragment: u.hash
      });
    }
  ),
  'query-json': tool(
    'Query string to JSON',
    'Group repeated URL parameters into arrays.',
    [address],
    ([s]) => {
      const params = url(s).searchParams;
      const map = new Map<string, string[]>();
      for (const [k, v] of params) {
        if (!map.has(k)) map.set(k, []);
        map.get(k)!.push(v);
      }
      return JSON.stringify(Object.fromEntries(map), null, 2);
    }
  ),
  'url-codec': tool(
    'URL component codec',
    'Encode or decode one percent-escaped URL component.',
    [sample, choice('Action', ['Encode', 'Decode'])],
    ([s, a]) => (a === 'Encode' ? encodeURIComponent(s) : decodeURIComponent(s))
  ),
  'base64-text': tool(
    'Base64 text codec',
    'Convert UTF-8 text to or from standard Base64.',
    [sample, choice('Action', ['Encode', 'Decode'])],
    ([s, a]) =>
      a === 'Encode'
        ? btoa(Array.from(new TextEncoder().encode(s), (b) => String.fromCharCode(b)).join(''))
        : new TextDecoder('utf-8', { fatal: true }).decode(
            Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
          )
  ),
  'html-escape': tool(
    'HTML entity escaper',
    'Escape markup characters for an HTML text snippet.',
    [text('Markup', '<h1>Tea & coffee</h1>')],
    ([s]) =>
      s
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;')
  ),
  'unicode-points': tool(
    'Unicode inspector',
    'List characters and their hexadecimal code points.',
    [text('Text', 'Café ☕')],
    ([s]) =>
      Array.from(
        s,
        (c) =>
          JSON.stringify(c) + '  U+' + c.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')
      ).join('\n')
  ),
  'byte-count': tool(
    'UTF-8 size',
    'Compare bytes with UTF-16 code units and Unicode character count.',
    [sample],
    ([s]) =>
      results({
        'UTF-8 bytes': new TextEncoder().encode(s).length,
        'UTF-16 units': s.length,
        'Code points': Array.from(s).length
      })
  ),
  'number-base': tool(
    'Integer base converter',
    'Convert unsigned binary, octal, decimal and hexadecimal integers.',
    [text('Integer', '255'), choice('Input base', ['10', '2', '8', '16'])],
    ([s, b]) => {
      check(
        s.length <= 500 &&
          Array.from(s).every((c) => /^[\da-f]$/i.test(c) && parseInt(c, 16) < Number(b)),
        'Use up to 500 digits valid in this base.'
      );
      const v = BigInt(({ 2: '0b', 8: '0o', 10: '', 16: '0x' }[Number(b)] ?? '') + s);
      return results({
        Binary: v.toString(2),
        Octal: v.toString(8),
        Decimal: v.toString(),
        Hex: v.toString(16).toUpperCase()
      });
    }
  ),
  'hex-color': tool(
    'Hex to RGB',
    'Generate RGB values and normalized channels from a six-digit color.',
    [text('Hex color', '#03665B')],
    ([s]) => {
      const raw = s.replace(/^#/, '');
      check(/^[\da-f]{6}$/i.test(raw), 'Use six hex digits.');
      const rgb = [0, 2, 4].map((i) => parseInt(raw.slice(i, i + 2), 16));
      return (
        'rgb(' +
        rgb.join(', ') +
        ')\nNormalized channels  ·  ' +
        rgb.map((v) => (v / 255).toFixed(4)).join(', ')
      );
    }
  ),
  'css-units': calc(
    'CSS font size converter',
    'Convert pixels to rem and percentage against a root font size.',
    [n('Pixels', 24), pos('Root pixels', 16)],
    (s, b) => ({ rem: s / b, Percent: (100 * s) / b })
  ),
  'identifier-style': tool(
    'Identifier converter',
    'Generate camelCase, PascalCase, snake_case and kebab-case names.',
    [text('Name', 'weekly report total')],
    ([s]) => {
      const parts = s
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .toLowerCase()
        .match(/[a-z0-9]+/g);
      check(parts && /^[a-z]/.test(parts[0]), 'Begin with a Latin letter.');
      const pascal = parts.map((w) => w[0].toUpperCase() + w.slice(1)).join('');
      return results({
        Camel: pascal[0].toLowerCase() + pascal.slice(1),
        Pascal: pascal,
        Snake: parts.join('_'),
        Kebab: parts.join('-')
      });
    }
  )
};
