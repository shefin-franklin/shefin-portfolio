'use client';
import { useState } from 'react';
import { emptyParty, emptyLine, money, totals, type Party, type Line } from './billing';
import { maxItems, readInvoice } from './invoice-draft';
import { Field, useTask } from './ui';
import { download } from './files';
import { invoicePdf } from './invoice-pdf';
import s from './studio.module.css';

const key = 'invoicecraft.clients.v1';
type Client = Party & { id: string };
function readClients(): Client[] {
  const saved = JSON.parse(localStorage.getItem(key) ?? '[]');
  if (
    !Array.isArray(saved) ||
    !saved.every(
      (c) =>
        c &&
        [c.id, c.name, c.address, c.gstin].every((v) => typeof v === 'string') &&
        c.id &&
        c.name.trim() &&
        c.name.length <= 65 &&
        c.address.trim() &&
        c.address.length <= 110 &&
        (!c.gstin || /^[0-9]{2}[A-Z0-9]{13}$/.test(c.gstin))
    ) ||
    new Set(saved.map((c) => c.id)).size !== saved.length
  )
    throw Error('Cannot read saved clients.');
  return saved;
}
function PartyFields({
  value,
  onChange,
  seller = false
}: {
  value: Party;
  onChange: (v: Party) => void;
  seller?: boolean;
}) {
  return (
    <>
      <Field
        label={seller ? 'Business name' : 'Client name'}
        required
        pattern='.*\S.*'
        maxLength={65}
        value={value.name}
        onValue={(name) => onChange({ ...value, name })}
      />
      <Field
        label='Address'
        required
        pattern='.*\S.*'
        maxLength={110}
        value={value.address}
        onValue={(address) => onChange({ ...value, address })}
      />
      <Field
        label={seller ? 'GSTIN' : 'GSTIN (if registered)'}
        required={seller}
        pattern='[0-9]{2}[A-Z0-9]{13}'
        title='15 characters starting with the two-digit state code'
        maxLength={15}
        value={value.gstin}
        onValue={(gstin) => onChange({ ...value, gstin: gstin.toUpperCase() })}
      />
    </>
  );
}
export default function InvoiceEditor() {
  const [seller, setSeller] = useState(emptyParty),
    [client, setClient] = useState(emptyParty);
  const [clients, setClients] = useState<Client[]>(),
    [selected, setSelected] = useState('');
  const [number, setNumber] = useState('INV-001'),
    [due, setDue] = useState(''),
    [date, setDate] = useState(''),
    [place, setPlace] = useState('');
  const [inter, setInter] = useState(false);
  const [items, setItems] = useState([emptyLine]);
  const { busy, status, run } = useTask();
  const storage = useTask();
  const drafts = useTask();
  function update(i: number, changes: Partial<Line>) {
    setItems(items.map((item, j) => (i === j ? { ...item, ...changes } : item)));
  }
  let bill: ReturnType<typeof totals> | undefined,
    problem = '';
  try {
    bill = totals(items, inter);
  } catch (e) {
    problem = e instanceof Error ? e.message : 'Check amounts.';
  }
  async function manage(action: 'load' | 'save' | 'delete') {
    const list = readClients();
    if (action === 'load') {
      setClients(list);
      setSelected('');
      return list.length ? 'Choose a saved client.' : 'No clients saved on this browser.';
    }
    if (
      action === 'save' &&
      (!client.name.trim() ||
        !client.address.trim() ||
        (client.gstin && !/^[0-9]{2}[A-Z0-9]{13}$/.test(client.gstin)))
    )
      throw Error('Enter client name, address and a valid GSTIN if registered.');
    if (selected) {
      const previous = clients?.find((c) => c.id === selected);
      const current = list.find((c) => c.id === selected);
      if (
        !current ||
        !previous ||
        current.name !== previous.name ||
        current.address !== previous.address ||
        current.gstin !== previous.gstin
      )
        throw Error(
          'This client changed in another tab. Load saved clients and select the latest copy.'
        );
    }
    const next = list.filter((c) => c.id !== selected);
    const id = selected || crypto.randomUUID();
    if (action === 'save') next.push({ ...client, id });
    localStorage.setItem(key, JSON.stringify(next));
    setClients(next);
    setSelected(action === 'save' ? id : '');
    if (action === 'delete') setClient(emptyParty);
    return action === 'save' ? 'Client saved on this browser.' : 'Client removed.';
  }
  const draft = { version: 1, seller, client, number, date, due, place, items, inter };
  async function restore(file: File) {
    if (file.size > 100000) throw Error('Draft exceeds 100 KB.');
    const next = readInvoice(await file.text());
    if (!confirm('Replace the current invoice with this draft?')) return;
    setSeller(next.seller);
    setClient(next.client);
    setNumber(next.number);
    setDate(next.date);
    setDue(next.due);
    setPlace(next.place);
    setInter(next.inter);
    setItems(next.items);
    setSelected('');
    storage.clear();
    return 'Invoice restored.';
  }
  async function save() {
    if (!bill) throw Error(problem);
    const pdf = await invoicePdf(draft);
    download('invoice-' + number.replaceAll('/', '-') + '.pdf', pdf);
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void run(save);
      }}
    >
      <fieldset disabled={busy || drafts.busy} className={s.grid}>
        <div className={s.stack}>
          <div className={s.panel}>
            <h2>Invoice details</h2>
            <details>
              <summary>Draft backup &amp; restore</summary>
              <div className={s.stack}>
                <small>
                  Keep an editable copy on your device. Drafts include client and tax details.
                </small>
                <button
                  type='button'
                  onClick={() =>
                    void drafts.run(async () => {
                      const data = readInvoice(JSON.stringify(draft));
                      download(
                        'invoice-draft.json',
                        new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
                      );
                      return 'Draft downloaded.';
                    })
                  }
                >
                  Download draft
                </button>
                <label>
                  Restore draft
                  <input
                    type='file'
                    accept='.json'
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) void drafts.run(() => restore(file));
                    }}
                  />
                </label>
                {drafts.status}
              </div>
            </details>
            <div className={s.fields}>
              <Field
                label='Invoice number'
                value={number}
                maxLength={16}
                pattern='[A-Za-z0-9\/\-]+'
                required
                onValue={setNumber}
              />
              <Field label='Issue date' type='date' required value={date} onValue={setDate} />
            </div>
            <Field
              label='Payment due (optional)'
              type='date'
              min={date || undefined}
              value={due}
              onValue={setDue}
            />
            <PartyFields value={seller} onChange={setSeller} seller />
            <Field
              label='Place of supply (state and code)'
              value={place}
              required
              pattern='.*\S.*'
              maxLength={55}
              onValue={setPlace}
            />
            <label>
              Tax treatment
              <select
                value={inter ? 'inter' : 'intra'}
                onChange={(e) => setInter(e.target.value === 'inter')}
              >
                <option value='intra'>Intrastate · CGST + SGST</option>
                <option value='inter'>Interstate · IGST</option>
              </select>
            </label>
          </div>
          <div className={s.panel}>
            <div className={s.row}>
              <h2>Bill to</h2>
              <button type='button' onClick={() => void storage.run(() => manage('load'))}>
                Load saved clients
              </button>
            </div>
            {!!clients?.length && (
              <label>
                Saved clients
                <select
                  value={selected}
                  onChange={(e) => {
                    setSelected(e.target.value);
                    setClient(clients.find((c) => c.id === e.target.value) ?? emptyParty);
                  }}
                >
                  <option value=''>New client</option>
                  {clients.map((c) => (
                    <option value={c.id} key={c.id}>
                      {c.name} · {c.address}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <PartyFields value={client} onChange={setClient} />
            <div className={s.actions}>
              <button type='button' onClick={() => void storage.run(() => manage('save'))}>
                {selected ? 'Update client' : 'Save client'}
              </button>
              {selected && (
                <button
                  type='button'
                  onClick={() => {
                    if (window.confirm('Remove this saved client?'))
                      void storage.run(() => manage('delete'));
                  }}
                >
                  Remove client
                </button>
              )}
            </div>
            {storage.status}
            <small>
              Saved clients are stored in this browser and visible to anyone using its profile.
            </small>
          </div>
        </div>
        <div className={s.panel}>
          <h2>Line items</h2>
          {items.map((item, i) => (
            <div className={s.stack} key={i}>
              <div className={s.row}>
                <strong>Item {i + 1}</strong>
                {items.length < maxItems && (
                  <button
                    type='button'
                    aria-label={'Duplicate item ' + (i + 1)}
                    onClick={() => setItems(items.toSpliced(i + 1, 0, { ...item }))}
                  >
                    Duplicate
                  </button>
                )}
                {i > 0 && (
                  <button
                    type='button'
                    aria-label={'Move item ' + (i + 1) + ' up'}
                    onClick={() => setItems(items.toSpliced(i - 1, 2, item, items[i - 1]))}
                  >
                    Move up
                  </button>
                )}
                {items.length > 1 && (
                  <button type='button' onClick={() => setItems(items.filter((_, j) => i !== j))}>
                    Remove
                  </button>
                )}
              </div>
              <Field
                label='Description'
                maxLength={55}
                value={item.description}
                required
                pattern='.*\S.*'
                onValue={(description) => update(i, { description })}
              />
              <div className={s.fields}>
                <Field
                  label='HSN / SAC'
                  required
                  maxLength={8}
                  pattern='[0-9]{4,8}'
                  value={item.code}
                  onValue={(code) => update(i, { code })}
                />
                <Field
                  label='Quantity'
                  type='number'
                  min={1}
                  max={9999}
                  required
                  value={item.quantity}
                  onValue={(quantity) => update(i, { quantity })}
                />
                <Field
                  label='Unit price before tax (₹)'
                  type='number'
                  step='0.01'
                  min='0'
                  max='99999999.99'
                  required
                  value={item.price}
                  onValue={(price) => update(i, { price })}
                />
                <Field
                  label='GST (%)'
                  type='number'
                  step='0.01'
                  min='0'
                  max='100'
                  required
                  value={item.rate}
                  onValue={(rate) => update(i, { rate })}
                />
              </div>
              <hr />
            </div>
          ))}
          {items.length < maxItems && (
            <button type='button' onClick={() => setItems([...items, emptyLine])}>
              + Add item
            </button>
          )}
          {bill ? (
            <>
              <div className={s.row}>
                Taxable value<strong>{money(bill.base)}</strong>
              </div>
              {inter ? (
                <div className={s.row}>
                  IGST<strong>{money(bill.igst)}</strong>
                </div>
              ) : (
                <>
                  <div className={s.row}>
                    CGST<strong>{money(bill.cgst)}</strong>
                  </div>
                  <div className={s.row}>
                    SGST<strong>{money(bill.sgst)}</strong>
                  </div>
                </>
              )}
              <hr />
              <div className={s.row}>
                Total due<span className={s.total}>{money(bill.total)}</span>
              </div>
            </>
          ) : (
            <p role='alert'>{problem}</p>
          )}
          <button className={s.primary} disabled={!bill}>
            Download invoice PDF
          </button>
          {status}
          <small>
            Up to {maxItems} items. Verify rates, registration details and tax requirements before
            issuing. This tool does not file returns or register e-invoices.
          </small>
        </div>
      </fieldset>
    </form>
  );
}
