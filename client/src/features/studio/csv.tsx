'use client';
import { useMemo, useState } from 'react';
import { defaults, readCsv, readJsonTable, transform, exportData } from './csv-data';
import { Field, useTask } from './ui';
import { download } from './files';
import s from './studio.module.css';

const sample =
  'Item,Category,Quantity,Price\nNotebook,Stationery,12,90.50\nPen,Stationery,10,20\nCable,Electronics,2,180\nNotebook,Stationery,12,90.50\nAdapter,Electronics,,275';
export default function Csv() {
  const [data, setData] = useState<ReturnType<typeof readCsv>>(),
    [options, setOptions] = useState(defaults),
    [page, setPage] = useState(0);
  const [source, setSource] = useState('');
  const { run, status, busy, clear } = useTask();
  function update(changes: Partial<typeof defaults>) {
    setOptions({ ...options, ...changes });
    setPage(0);
  }
  async function load(file?: File) {
    if (file && file.size > 2000000) throw Error('Choose a file up to 2 MB.');
    const raw = file ? await file.text() : sample;
    const next = file?.name.toLowerCase().endsWith('.json') ? readJsonTable(raw) : readCsv(raw);
    setData(next);
    setSource(file?.name ?? 'Sample inventory');
    setOptions(defaults);
    setPage(0);
  }
  const { filtered, duplicates, empty } = useMemo(
    () => transform(data?.rows ?? [], options),
    [data, options]
  );
  const count = Math.ceil(filtered.length / 25);
  function save(json: boolean) {
    if (!data) return;
    download(
      json ? 'rows.json' : 'rows.csv',
      new Blob([exportData(data.columns, filtered, json)], {
        type: json ? 'application/json' : 'text/csv;charset=utf-8'
      })
    );
  }
  return (
    <fieldset disabled={busy} className={s.stack}>
      <div className={s.panel}>
        <div className={s.row}>
          <h2>{source || 'Open a spreadsheet'}</h2>
          <div className={s.actions}>
            <button onClick={() => void run(() => load())}>Try example</button>
            {data && (
              <button
                onClick={() => {
                  clear();
                  setData(undefined);
                  setSource('');
                  update(defaults);
                }}
              >
                Clear data
              </button>
            )}
          </div>
        </div>
        <label>
          CSV, TSV or JSON file
          <input
            type='file'
            accept='.csv,.tsv,.json'
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void run(() => load(file));
            }}
          />
        </label>
        <small>
          Files stay in this browser. Choose a UTF-8 file up to 2 MB with a header row or a JSON
          array of flat records. Study Deck and Attendance Planner backups are supported. JSON nulls
          become empty cells.
        </small>
        {status}
      </div>
      {data && (
        <div className={s.panel}>
          <div className={s.fields}>
            <Field
              label='Search all columns'
              type='search'
              value={options.search}
              onValue={(search) => update({ search })}
            />
            <label>
              Sort column
              <select
                value={options.sort}
                onChange={(e) => update({ sort: Number(e.target.value) })}
              >
                <option value={-1}>File order</option>
                {data.columns.map((c, i) => (
                  <option key={c} value={i}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Order
              <select
                disabled={options.sort < 0}
                value={Number(options.descending)}
                onChange={(e) => update({ descending: e.target.value === '1' })}
              >
                <option value={0}>Ascending</option>
                <option value={1}>Descending</option>
              </select>
            </label>
          </div>
          <div className={s.actions}>
            <label className={s.check}>
              <input
                type='checkbox'
                checked={options.trim}
                onChange={(e) => update({ trim: e.target.checked })}
              />
              Trim spaces
            </label>
            <label className={s.check}>
              <input
                type='checkbox'
                checked={options.unique}
                onChange={(e) => update({ unique: e.target.checked })}
              />
              Remove duplicate rows
            </label>
            <button onClick={() => update(defaults)}>Reset view</button>
          </div>
          <div className={s.row}>
            <strong>
              {filtered.length} of {data.rows.length} rows
            </strong>
            <span>
              {data.columns.length} columns · {duplicates} duplicates{' '}
              {options.unique ? 'removed' : 'found'} · {empty} empty cells
            </span>
          </div>
          {count > 0 ? (
            <>
              <div
                className={s.csvTable}
                // Keyboard users need to focus the horizontally scrollable grid.
                // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
                tabIndex={0}
                role='region'
                aria-label='Spreadsheet preview'
              >
                <table>
                  <thead>
                    <tr>
                      {data.columns.map((c) => (
                        <th key={c} scope='col'>
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.slice(page * 25, page * 25 + 25).map((row, i) => (
                      <tr key={i}>
                        {row.map((v, j) => (
                          <td key={j}>{v}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className={s.row}>
                <button disabled={!page} onClick={() => setPage(page - 1)}>
                  Previous
                </button>
                <span>
                  Page {page + 1} of {count}
                </span>
                <button disabled={page >= count - 1} onClick={() => setPage(page + 1)}>
                  Next
                </button>
              </div>
            </>
          ) : (
            <p>No rows match your search.</p>
          )}
          <div className={s.actions}>
            <button disabled={!count} className={s.primary} onClick={() => save(false)}>
              Download CSV
            </button>
            <button disabled={!count} onClick={() => save(true)}>
              Download JSON
            </button>
          </div>
          <small>
            Exports include all matching rows. CSV prefixes potential formulas with an apostrophe.
            JSON preserves values as text.
          </small>
        </div>
      )}
    </fieldset>
  );
}
