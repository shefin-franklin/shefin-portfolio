import Papa from 'papaparse';
export function readCsv(raw: string) {
  if (raw.length > 2000000) throw Error('Choose up to 2 MB of text.');
  if (!raw.trim() || raw.includes('\0') || raw.includes('\uFFFD'))
    throw Error('Choose a non-empty UTF-8 CSV or TSV.');
  const { data, errors, meta } = Papa.parse<string[]>(raw, {
    skipEmptyLines: true,
    delimitersToGuess: [',', ';', '\t', '|'],
    preview: 10002
  });
  const [header, ...rows] = data;
  if (errors.length || !header || header.length < 2 || !rows.length)
    throw Error(
      'Use a header, at least two columns and one data row. Check the delimiter and quotes.'
    );
  if (
    meta.truncated ||
    header.length > 60 ||
    rows.length > 10000 ||
    rows.length * header.length > 200000
  )
    throw Error('Use up to 60 columns, 10,000 rows and 200,000 cells.');
  const columns = header.map((h) => h.trim());
  if (columns.some((c) => !c || c.length > 100) || new Set(columns).size !== columns.length)
    throw Error('Give each column a unique, non-empty heading up to 100 characters.');
  const invalid = rows.findIndex((row) => row.length !== columns.length);
  if (invalid !== -1) throw Error('Check the column count in data row ' + (invalid + 1) + '.');
  return { columns, rows };
}
export const defaults = { trim: false, unique: false, search: '', sort: -1, descending: false };
export function transform(rows: string[][], options: typeof defaults) {
  const { trim, unique, search, sort, descending } = options;
  const seen = new Set<string>();
  const query = search.trim().toLowerCase();
  let duplicates = 0,
    empty = 0;
  const filtered = rows
    .map((row) => (trim ? row.map((cell) => cell.trim()) : row))
    .filter((row) => {
      if (query && !row.some((v) => v.toLowerCase().includes(query))) return false;
      const key = JSON.stringify(row);
      if (seen.has(key)) {
        duplicates++;
        if (unique) return false;
      }
      seen.add(key);
      empty += row.filter((v) => !v.trim()).length;
      return true;
    });
  if (sort >= 0) {
    const compare = new Intl.Collator(undefined, { numeric: true }).compare;
    const numeric = filtered.every(
      (r) =>
        !r[sort].trim() ||
        (/^[+-]?\d+(\.\d+)?$/.test(r[sort].trim()) && Number.isFinite(Number(r[sort])))
    );
    filtered.sort((a, b) => {
      const x = a[sort],
        y = b[sort];
      if (!x.trim() || !y.trim()) return Number(!x.trim()) - Number(!y.trim());
      return (descending ? -1 : 1) * (numeric ? Number(x) - Number(y) : compare(x, y));
    });
  }
  return { filtered, duplicates, empty };
}

export function exportData(columns: string[], rows: string[][], json: boolean) {
  if (json)
    return JSON.stringify(
      rows.map((row) => Object.fromEntries(columns.map((name, i) => [name, row[i]]))),
      null,
      2
    );
  // Spreadsheet programs may evaluate formulas even when fields are CSV quoted.
  return '\uFEFF' + Papa.unparse([columns, ...rows], { escapeFormulae: /^\s*[=+@\-\t\r\n]/ });
}
