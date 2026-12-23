import { useEffect, useRef, useState } from 'react';
import { Icons } from '@/components/icons';
import { type Resume, type Section, type Entry, hasContent } from '#shared/resume';
import { accept, crop } from '../artwork/crop';
import { accountRequest, type Profile } from '../authentication/account/api';
import { useToolMember } from '../tools/member';
import { blankEntry, move, section, cleanInput } from './model';
import s from './resume.module.css';

export type EditProps = { doc: Resume; update: (next: Resume) => void };
const contact = [
  ['name', 'Full name', 'Maya Joseph', 90],
  ['role', 'Target role', 'Product Designer', 100],
  ['email', 'Email', 'maya@example.com', 150],
  ['phone', 'Phone', '+91 90000 00000', 40],
  ['location', 'Location', 'Kochi, India', 100],
  ['website', 'Portfolio', 'example.com', 240],
  ['linkedin', 'LinkedIn', 'linkedin.com/in/…', 240],
  ['github', 'GitHub', 'github.com/…', 240]
] as const;

function Basics({ doc, update }: EditProps) {
  const file = useRef<HTMLInputElement>(null);
  const { member } = useToolMember('mirror');
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const pending = useRef<{ controller: AbortController; doc: Resume; id?: string } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    pending.current = { controller, doc, id: member?.id };
    return () => controller.abort();
  }, [doc, member?.id]);
  async function fill(image?: File) {
    const operation = pending.current?.controller;
    if (!operation) return;
    setBusy(true);
    setError('');
    try {
      if (image) {
        const photo = await crop(image, 'photo');
        if (!operation.signal.aborted) update({ ...doc, photo });
      } else {
        const account = await accountRequest<Profile>(
          '/api/auth/me',
          'GET',
          undefined,
          operation.signal
        );
        if (operation.signal.aborted) return;
        if (account.member !== member?.id) throw Error();
        update({
          ...doc,
          name: doc.name || account.name.slice(0, 90),
          email: doc.email || account.email.slice(0, 150),
          website: doc.website || account.website.slice(0, 240),
          photo: doc.photo || account.photo
        });
      }
    } catch {
      setError(
        image
          ? 'Choose a JPEG, WebP or PNG image up to 2 MB.'
          : 'Could not load your account. Refresh and try again.'
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <fieldset className={s.stack} disabled={busy}>
      <div className={s.grid}>
        {contact.map(([key, label, placeholder, max]) => (
          <label key={key}>
            {label}
            <input
              value={doc[key]}
              placeholder={placeholder}
              maxLength={max}
              type={key === 'phone' ? 'tel' : key === 'email' ? 'email' : 'text'}
              onChange={(e) => update({ ...doc, [key]: cleanInput(e.target.value) })}
            />
          </label>
        ))}
      </div>
      <div className={s.buttons}>
        <input
          type='file'
          ref={file}
          accept={accept}
          hidden
          onChange={(e) => {
            const image = e.target.files?.[0];
            e.target.value = '';
            if (image) void fill(image);
          }}
        />
        <button onClick={() => file.current?.click()}>
          <Icons.media size={16} />
          {doc.photo ? 'Replace photo' : 'Add photo'}
        </button>
        {doc.photo && <button onClick={() => update({ ...doc, photo: '' })}>Remove photo</button>}
        {member && <button onClick={() => void fill()}>Fill from account</button>}
      </div>
      <small>
        {busy ? 'Preparing…' : error || 'Photo optional. Leave fields blank to omit them.'}
      </small>
    </fieldset>
  );
}
function Sort({
  index,
  total,
  label,
  shift,
  remove
}: {
  index: number;
  total: number;
  label: string;
  shift: (by: number) => void;
  remove: () => void;
}) {
  return (
    <div className={s.buttons}>
      <button aria-label={'Move ' + label + ' up'} disabled={!index} onClick={() => shift(-1)}>
        <Icons.chevronUp size={16} />
      </button>
      <button
        aria-label={'Move ' + label + ' down'}
        disabled={index === total - 1}
        onClick={() => shift(1)}
      >
        <Icons.chevronDown size={16} />
      </button>
      <button aria-label={'Remove ' + label} className={s.danger} onClick={remove}>
        <Icons.trash size={15} />
      </button>
    </div>
  );
}

function Group({
  item,
  change,
  total
}: {
  item: Section;
  change: (value: Section) => void;
  total: number;
}) {
  const entries = item.entries;
  const max = entries.length >= 12 || total >= 40;
  function edit(index: number, patch: Partial<Entry>) {
    change({
      ...item,
      entries: entries.map((entry, i) => (index === i ? { ...entry, ...patch } : entry))
    });
  }
  return (
    <div className={s.stack}>
      <label>
        Section heading
        <input
          maxLength={48}
          value={item.heading}
          onChange={(e) => change({ ...item, heading: cleanInput(e.target.value) })}
        />
      </label>
      <label>
        Section text
        <textarea
          rows={2}
          maxLength={1600}
          placeholder={
            item.heading === 'Skills'
              ? 'TypeScript, React, Node.js…'
              : 'Optional introduction or list'
          }
          value={item.text}
          onChange={(e) => change({ ...item, text: cleanInput(e.target.value) })}
        />
      </label>
      {entries.map((entry, index) => (
        <div className={s.block} key={index}>
          <div className={s.row}>
            <strong>Entry {index + 1}</strong>
            <Sort
              label={'entry ' + (index + 1)}
              index={index}
              total={entries.length}
              shift={(by) => change({ ...item, entries: move(entries, index, by) })}
              remove={() => {
                if (!Object.values(entry).some(Boolean) || confirm('Remove this entry?'))
                  change({ ...item, entries: entries.filter((_, i) => i !== index) });
              }}
            />
          </div>
          <label>
            Title, role or degree
            <input
              value={entry.title}
              maxLength={110}
              onChange={(e) => edit(index, { title: cleanInput(e.target.value) })}
            />
          </label>
          <div className={s.grid}>
            <label>
              Organization
              <input
                value={entry.organization}
                maxLength={110}
                onChange={(e) => edit(index, { organization: cleanInput(e.target.value) })}
              />
            </label>
            <label>
              Dates
              <input
                value={entry.dates}
                maxLength={50}
                placeholder='2022 – Present'
                onChange={(e) => edit(index, { dates: cleanInput(e.target.value) })}
              />
            </label>
          </div>
          <label>
            Link
            <input
              value={entry.link}
              maxLength={240}
              placeholder='Optional HTTPS link'
              onChange={(e) => edit(index, { link: cleanInput(e.target.value) })}
            />
          </label>
          <label>
            Highlights
            <textarea
              value={entry.description}
              rows={4}
              maxLength={1600}
              placeholder='One achievement per line'
              onChange={(e) => edit(index, { description: cleanInput(e.target.value) })}
            />
          </label>
        </div>
      ))}
      <button disabled={max} onClick={() => change({ ...item, entries: [...entries, blankEntry] })}>
        <Icons.add size={16} /> {max ? 'Entry limit reached' : 'Add entry'}
      </button>
    </div>
  );
}
export function Content({ doc, update }: EditProps) {
  const [active, open] = useState<number | null>(-2);
  const sections = doc.sections;
  const total = sections.reduce((sum, item) => sum + item.entries.length, 0);
  const write = (next: Section[]) => update({ ...doc, sections: next });
  function accordion(index: number, label: string, count: string, icon: typeof Icons.user) {
    const Icon = icon;
    return (
      <button
        className={s.toggle}
        aria-expanded={active === index}
        onClick={() => open(index === active ? null : index)}
      >
        <Icon size={18} />
        <strong>{label}</strong>
        <small>{count}</small>
        <Icons.chevronDown size={16} />
      </button>
    );
  }
  return (
    <>
      {accordion(-2, 'Personal details', '', Icons.user)}
      {active === -2 && (
        <div className={s.chunk}>
          <Basics doc={doc} update={update} />
        </div>
      )}
      {accordion(
        -1,
        'Professional summary',
        doc.summary.trim() ? doc.summary.length + ' / 1600' : '',
        Icons.post
      )}
      {active === -1 && (
        <div className={s.chunk}>
          <label>
            Summary
            <textarea
              value={doc.summary}
              maxLength={1600}
              rows={6}
              placeholder='Describe your focus, experience and a measurable outcome.'
              onChange={(e) => update({ ...doc, summary: cleanInput(e.target.value) })}
            />
          </label>
        </div>
      )}
      {sections.map((item, index) => (
        <div key={index}>
          {accordion(
            index,
            item.heading || 'Untitled section',
            item.entries.length ? String(item.entries.length) : hasContent(item) ? 'Added' : '',
            Icons.gripVertical
          )}
          {active === index && (
            <div className={s.chunk}>
              <div className={s.row}>
                <small>
                  Section {index + 1} of {sections.length}
                </small>
                <Sort
                  label={item.heading || 'section'}
                  total={sections.length}
                  index={index}
                  shift={(by) => {
                    write(move(sections, index, by));
                    open(index + by);
                  }}
                  remove={() => {
                    if (!hasContent(item) || confirm('Remove this section and its entries?')) {
                      write(sections.filter((_, i) => index !== i));
                      open(null);
                    }
                  }}
                />
              </div>
              <Group
                item={item}
                total={total}
                change={(value) => write(sections.map((other, i) => (i === index ? value : other)))}
              />
            </div>
          )}
        </div>
      ))}
      <div className={s.chunk}>
        <button
          disabled={sections.length >= 12}
          onClick={() => {
            write([...sections, section('')]);
            open(sections.length);
          }}
        >
          <Icons.add size={16} />
          Add custom section
        </button>
      </div>
    </>
  );
}
