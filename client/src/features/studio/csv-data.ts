import Papa from 'papaparse';
function validateSize(columns: number, rows: number) {
  if (columns > 60 || rows > 10000 || rows * columns > 200000)
    throw Error('Use up to 60 columns, 10,000 rows and 200,000 cells.');
}

function checkHeadings(columns: string[]) {
  if (columns.some((c) => !c.trim() || c.length > 100) || new Set(columns).size !== columns.length)
    throw Error('Give each column a unique, non-empty heading up to 100 characters.');
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

// Old study and attendance backups, and CSV Studio exports, are flat JSON tables.
export function readJsonTable(raw: string) {
  if (raw.length > 2000000) throw Error('Choose up to 2 MB of text.');
  let data: unknown;
  try {
    data = JSON.parse(raw.replace(/^\uFEFF/, ''));
  } catch {
    throw Error('Choose a valid UTF-8 JSON file.');
  }
  if (!Array.isArray(data) || !data.length) throw Error('Use a non-empty JSON array of records.');
  if (!record(data[0])) throw Error('Each JSON row must be an object.');
  const columns = Object.keys(data[0]);
  validateSize(columns.length, data.length);
  if (!columns.length) throw Error('Add at least one column.');
  checkHeadings(columns);
  const rows = data.map((item: unknown, i) => {
    if (
      !record(item) ||
      Object.keys(item).length !== columns.length ||
      !columns.every((key) => Object.hasOwn(item, key))
    )
      throw Error('Check the fields in JSON row ' + (i + 1) + '. Each row needs the same keys.');
    return columns.map((key) => {
      const value = item[key];
      if (value === null) return '';
      if (typeof value === 'string' || typeof value === 'boolean') return String(value);
      if (
        typeof value === 'number' &&
        Number.isFinite(value) &&
        (!Number.isInteger(value) || Number.isSafeInteger(value))
      )
        return String(value);
      throw Error(
        'Use flat values in row ' + (i + 1) + '. Quote large numbers and remove nested objects.'
      );
    });
  });
  return { columns, rows };
}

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
  if (meta.truncated) throw Error('Use at most 10,000 rows.');
  validateSize(header.length, rows.length);
  const columns = header.map((h) => h.trim());
  checkHeadings(columns);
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
