'use client';
import { useState } from 'react';
import { Field, useTask } from './ui';
import { type Ledger, type Expense, validateLedger, settle } from './ledger';
import { money } from './billing';
import { download } from './files';
import s from './studio.module.css';

const empty: Ledger = { people: [], expenses: [] };
const amount = (n: number) => money(n).replace('₹', '');
function fresh(n: number): Expense {
  return { label: '', amount: '', payer: 0, weights: Array(n).fill(1) };
}
export default function Split() {
  const [ledger, setLedger] = useState(empty),
    [names, setNames] = useState(''),
    [draft, setDraft] = useState(fresh(0)),
    [edit, setEdit] = useState(-1);
  const { run, busy, status, clear } = useTask();
  const { people, expenses } = ledger;
  const summary = people.length ? settle(ledger) : null;
  function load(next: Ledger, index = -1) {
    setLedger(next);
    setDraft(index < 0 ? fresh(next.people.length) : next.expenses[index]);
    setEdit(index);
    clear();
  }
  async function restore(file: File) {
    if (file.size > 256000) throw Error('Choose a SplitLedger backup under 256 KB.');
    let next: Ledger;
    try {
      next = validateLedger(JSON.parse(await file.text()));
    } catch {
      throw Error('Invalid SplitLedger backup. Your group is unchanged.');
    }
    if (!people.length || confirm('Replace this group and all its expenses?')) load(next);
  }
  async function pdf() {
    if (!summary) return;
    const { Sheet, publish } = await import('./press');
    const page = new Sheet(595, 842);
    const accent = '#075b51';
    page.box(0, 0, 595, 7, accent);
    page.text('SplitLedger', 36, 33, 260, 24, { font: 'bold' });
    page.text('INR ' + money(summary.total).slice(1), 296, 37, 262, 16, {
      align: 'right',
      font: 'bold',
      color: accent
    });
    page.text('GROUP BALANCES   /   INR', 36, 94, 515, 11, { font: 'bold', color: accent });
    [
      ['Person', 'Paid', 'Share', 'Balance'],
      ...summary.balances.map((b) => [b.name, amount(b.paid), amount(b.share), amount(b.net)])
    ].forEach((fields, i) => {
      const y = 120 + i * 17;
      if (i % 2 === 0) page.box(36, y, 523, 17, '#edf5f2');
      fields.forEach((v, k) =>
        page.text(v, k ? 214 + (k - 1) * 114 : 41, y + 3, k ? 108 : 168, 10, {
          font: i ? 'sans' : 'bold',
          align: k ? 'right' : 'left'
        })
      );
    });
    page.text('SUGGESTED PAYMENTS', 36, 503, 520, 11, { font: 'bold', color: accent });
    summary.transfers.forEach((t, i) =>
      page.text(
        t.from + ' pays ' + t.to + '   /   INR ' + amount(t.amount),
        36,
        527 + i * 15,
        523,
        10
      )
    );
    if (!summary.transfers.length) page.text('All settled', 36, 527, 520, 12);
    download('settlement.pdf', await publish('SplitLedger settlement', [page]));
  }
  return (
    <fieldset disabled={busy} className={s.grid}>
      <div className={s.stack}>
        <div className={s.panel}>
          <h2>Group expenses</h2>
          {!summary ? (
            <>
              <Field
                label='Names separated by commas'
                placeholder='Anu, Alex, Maya'
                value={names}
                onValue={setNames}
                maxLength={820}
              />
              <div className={s.actions}>
                <button
                  className={s.primary}
                  onClick={() =>
                    void run(async () =>
                      load(validateLedger({ people: names.split(','), expenses: [] }))
                    )
                  }
                >
                  Create group
                </button>
                <button
                  onClick={() =>
                    load({
                      people: ['Anu', 'Alex', 'Maya'],
                      expenses: [
                        { label: 'Dinner', payer: 0, amount: '850', weights: [1, 1, 1] },
                        { label: 'Taxi', payer: 1, amount: '240', weights: [1, 1, 0] }
                      ]
                    })
                  }
                >
                  Try example
                </button>
              </div>
            </>
          ) : (
            <>
              <div className={s.row}>
                <strong>
                  {people.length} people · {expenses.length} expenses
                </strong>
                <button
                  onClick={() => {
                    if (confirm('Clear this group and its expenses?')) {
                      setNames('');
                      load(empty);
                    }
                  }}
                >
                  New group
                </button>
              </div>
              <button
                onClick={() =>
                  download(
                    'split-ledger.json',
                    new Blob([JSON.stringify(ledger)], { type: 'application/json' })
                  )
                }
              >
                Save group
              </button>
            </>
          )}
          <label>
            Restore group
            <input
              type='file'
              accept='.json'
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void run(() => restore(f));
              }}
            />
          </label>
          <small>
            Only saved expenses are included. Download a backup before leaving. Your data stays on
            this device.
          </small>
          {status}
        </div>
        {summary && (
          <div className={s.panel}>
            <h2>{edit < 0 ? 'Add expense' : 'Edit expense'}</h2>
            <Field
              label='Description'
              maxLength={40}
              value={draft.label}
              onValue={(label) => setDraft({ ...draft, label })}
            />
            <div className={s.fields}>
              <Field
                label='Amount (₹)'
                inputMode='decimal'
                value={draft.amount}
                onValue={(amount) => setDraft({ ...draft, amount })}
              />
              <label>
                Paid by
                <select
                  value={draft.payer}
                  onChange={(e) => setDraft({ ...draft, payer: Number(e.target.value) })}
                >
                  {people.map((name, i) => (
                    <option key={name} value={i}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <small>Use 1 for an equal share, 2 for a double share and 0 to exclude someone.</small>
            <div className={s.fields}>
              {people.map((name, i) => (
                <Field
                  key={name}
                  type='number'
                  min={0}
                  max={99}
                  label={name + ' · shares'}
                  value={Number.isFinite(draft.weights[i]) ? String(draft.weights[i]) : ''}
                  onValue={(v) =>
                    setDraft({
                      ...draft,
                      weights: draft.weights.with(i, v === '' ? NaN : Number(v))
                    })
                  }
                />
              ))}
            </div>
            <div className={s.actions}>
              <button
                className={s.primary}
                onClick={() =>
                  void run(async () =>
                    load(
                      validateLedger({
                        people,
                        expenses: edit < 0 ? [...expenses, draft] : expenses.with(edit, draft)
                      })
                    )
                  )
                }
              >
                {edit < 0 ? 'Add to ledger' : 'Save changes'}
              </button>
              <button onClick={() => load(ledger)}>
                {edit < 0 ? 'Reset fields' : 'Cancel edit'}
              </button>
            </div>
          </div>
        )}
      </div>
      <div className={s.stack}>
        <div className={s.panel}>
          <h2>Settlement plan</h2>
          {!summary ? (
            <p>Create a group of 2–20 people or try the example to see who pays whom.</p>
          ) : (
            <>
              <div className={s.row}>
                Total spent<strong className={s.total}>{money(summary.total)}</strong>
              </div>
              {summary.balances.map((b) => (
                <div key={b.name}>
                  <div className={s.row}>
                    <strong>{b.name}</strong>
                    <span>
                      {b.net > 0 ? 'Gets back ' : b.net < 0 ? 'Owes ' : ''}
                      {money(Math.abs(b.net))}
                    </span>
                  </div>
                  <small>
                    Paid {money(b.paid)} · Share {money(b.share)}
                  </small>
                </div>
              ))}
              <hr />
              {summary.transfers.map((v, i) => (
                <div className={s.row} key={i}>
                  <span>
                    {v.from} → {v.to}
                  </span>
                  <strong>{money(v.amount)}</strong>
                </div>
              ))}
              {!summary.transfers.length && (
                <p>{expenses.length ? 'All settled.' : 'Add a shared expense to start.'}</p>
              )}
              <button disabled={!expenses.length} onClick={() => void run(pdf)}>
                Download settlement PDF
              </button>
            </>
          )}
        </div>
        {!!expenses.length && (
          <div className={s.panel}>
            <h2>Expense history</h2>
            {expenses.map((e, i) => (
              <div className={s.row} key={i}>
                <div>
                  <strong>{e.label}</strong>
                  <p>
                    {people[e.payer]} · ₹{e.amount}
                  </p>
                </div>
                <div className={s.actions}>
                  <button
                    disabled={edit >= 0}
                    onClick={() => {
                      if (
                        !(draft.label || draft.amount) ||
                        confirm('Discard the unsaved expense to edit this one?')
                      )
                        load(ledger, i);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    disabled={edit >= 0}
                    onClick={() => {
                      if (confirm('Remove this expense?'))
                        setLedger({ ...ledger, expenses: expenses.toSpliced(i, 1) });
                    }}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </fieldset>
  );
}
