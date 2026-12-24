import Papa from 'papaparse';
import { batchSize } from '#shared/certificates';
export function parseRoster(csv: string) {
  const result = Papa.parse<string[]>(csv, { delimiter: ',', skipEmptyLines: 'greedy' });
  const [header, ...rows] = result.data;
  const indices = header?.flatMap((v, i) => (v.trim().toLowerCase() === 'name' ? [i] : [])) ?? [];
  if (indices.length !== 1) throw Error('Include exactly one column headed name.');
  if (result.errors.length || rows.some((row) => row.length !== header.length))
    throw Error('Check CSV quoting and column counts.');
  if (rows.length === 0 || rows.length > batchSize)
    throw Error('Choose 1–' + batchSize + ' recipients per batch.');
  return rows.map((row, i) => {
    const name = row[indices[0]].trim();
    if (!name || name.length > 90 || /[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}\uFFFD]/u.test(name))
      throw Error(
        'Check the name in recipient row ' + (i + 1) + '. Use 1–90 characters on one line.'
      );
    return name;
  });
}
