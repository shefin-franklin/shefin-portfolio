import Image from 'next/image';
import { useRef } from 'react';
import { Icons } from '@/components/icons';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { thumbnail } from '@/lib/thumbnail';
import {
  palettes,
  backgrounds,
  typefaces,
  maxLinks,
  type BioPage,
  type BioLink
} from '#shared/bio';
import s from './bio.module.css';

type Fields = { page: BioPage; update: (patch: Partial<BioPage>) => void };

export function Profile({
  page,
  update,
  host,
  locked,
  upload
}: Fields & {
  host: string;
  locked: boolean;
  upload: (work: Promise<string>) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <div className={s.row}>
        <div className={s.smallPhoto}>
          {page.photo ? (
            <Image unoptimized width={64} height={64} src={page.photo} alt='Profile' />
          ) : (
            <Icons.user size={27} />
          )}
        </div>
        <input
          ref={input}
          hidden
          type='file'
          aria-label='Profile photo'
          accept='image/jpeg,image/png,image/webp'
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = '';
            if (file)
              upload(
                file.size <= 2_097_152 &&
                  ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
                  ? thumbnail(file, 200)
                  : Promise.reject()
              );
          }}
        />
        <Button type='button' variant='outline' onClick={() => input.current?.click()}>
          <Icons.upload />
          {page.photo ? 'Change photo' : 'Upload photo'}
        </Button>
        {page.photo && (
          <Button type='button' variant='ghost' onClick={() => update({ photo: '' })}>
            Remove
          </Button>
        )}
      </div>
      <label>
        Username
        <span className={s.address}>
          {host}/u/
          <Input
            autoCapitalize='none'
            autoComplete='off'
            value={page.handle}
            disabled={locked}
            placeholder='username'
            maxLength={32}
            onChange={(e) => update({ handle: e.target.value.toLowerCase() })}
          />
        </span>
      </label>
      <label htmlFor='bio-name'>
        Display name
        <Input
          id='bio-name'
          maxLength={60}
          value={page.name}
          placeholder='Your public name'
          onChange={(e) => update({ name: e.target.value })}
        />
      </label>
      <label htmlFor='bio-intro'>
        <span className={s.spread}>
          Bio <small className={s.subtle}>{page.intro.length}/180</small>
        </span>
        <Textarea
          id='bio-intro'
          value={page.intro}
          placeholder='A few words about you'
          maxLength={180}
          rows={3}
          onChange={(e) => update({ intro: e.target.value })}
        />
      </label>
      <label className={s.check}>
        <input
          type='checkbox'
          checked={page.indexed}
          onChange={(e) => update({ indexed: e.target.checked })}
        />
        Allow search engines to index this page
      </label>
      <p className={s.subtle}>
        Anyone can see a published page. Keep personal details private.{' '}
        {locked
          ? 'Your username is fixed.'
          : 'Your username becomes permanent when you first publish.'}
      </p>
    </>
  );
}

export function Appearance({ page, update }: Fields) {
  return (
    <>
      <fieldset>
        <legend>Colour palette</legend>
        <div className={s.swatches}>
          {palettes.map((p) => (
            <button
              type='button'
              key={p}
              aria-pressed={page.palette === p}
              onClick={() => update({ palette: p })}
            >
              <span data-color={p} />
              {p}
            </button>
          ))}
        </div>
      </fieldset>
      <label>
        Cover
        <NativeSelect
          value={page.background}
          onChange={(e) => update({ background: e.target.value as BioPage['background'] })}
        >
          {backgrounds.map((b) => (
            <NativeSelectOption key={b} value={b}>
              {b[0].toUpperCase() + b.slice(1)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>
      <label>
        Font
        <NativeSelect
          value={page.font}
          onChange={(e) => update({ font: e.target.value as BioPage['font'] })}
        >
          {typefaces.map((f) => (
            <NativeSelectOption key={f} value={f}>
              {{ sans: 'Sans serif', serif: 'Serif', mono: 'Monospace' }[f]}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </label>
    </>
  );
}

function localTime(value: string | null) {
  if (!value) return '';
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function Links({
  page: { links },
  update,
  clicks
}: Fields & { clicks: Record<string, number> }) {
  function move(from: number, to: number) {
    if (from < 0 || to < 0 || from === to || to >= links.length) return;
    const ordered = links.slice();
    ordered.splice(to, 0, ...ordered.splice(from, 1));
    update({ links: ordered });
  }
  return (
    <>
      <div className={s.spread}>
        <p className={s.subtle}>
          {links.length} of {maxLinks} links
        </p>
        <Button
          type='button'
          variant='outline'
          disabled={links.length >= maxLinks}
          onClick={() =>
            update({
              links: [
                ...links,
                {
                  id: crypto.randomUUID(),
                  label: '',
                  url: '',
                  enabled: true,
                  start: null,
                  end: null
                }
              ]
            })
          }
        >
          <Icons.add />
          Add link
        </Button>
      </div>
      {!links.length && <p>Add your first website or social profile to get started.</p>}
      {links.map((item, i) => {
        const patch = (values: Partial<BioLink>) =>
          update({ links: links.map((l) => (l.id === item.id ? { ...l, ...values } : l)) });
        return (
          <div
            key={item.id}
            className={s.linkRow}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              move(
                links.findIndex((l) => l.id === e.dataTransfer.getData('application/x-bio-link')),
                i
              );
            }}
          >
            <div className={s.spread}>
              <div className={s.row}>
                <span
                  className={s.handle}
                  title='Drag to reorder'
                  draggable
                  onDragStart={(e) => e.dataTransfer.setData('application/x-bio-link', item.id)}
                >
                  <Icons.gripVertical size={18} />
                </span>
                <small>{clicks[item.id] ?? 0} clicks</small>
              </div>
              <div className={s.row}>
                <Button
                  type='button'
                  size='icon-sm'
                  variant='outline'
                  aria-label={'Move link ' + (i + 1) + ' up'}
                  disabled={!i}
                  onClick={() => move(i, i - 1)}
                >
                  <Icons.chevronUp />
                </Button>
                <Button
                  type='button'
                  size='icon-sm'
                  variant='outline'
                  aria-label={'Move link ' + (i + 1) + ' down'}
                  disabled={i === links.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  <Icons.chevronDown />
                </Button>
                <Button
                  type='button'
                  size='icon-sm'
                  variant='ghost'
                  aria-label={'Remove link ' + (i + 1)}
                  onClick={() => update({ links: links.filter((l) => l.id !== item.id) })}
                >
                  <Icons.trash />
                </Button>
              </div>
            </div>
            <label htmlFor={'label-' + item.id}>
              Link title
              <Input
                id={'label-' + item.id}
                placeholder='My portfolio'
                maxLength={60}
                value={item.label}
                onChange={(e) => patch({ label: e.target.value })}
              />
            </label>
            <label htmlFor={'url-' + item.id}>
              Address
              <Input
                id={'url-' + item.id}
                inputMode='url'
                autoCapitalize='none'
                placeholder='https://example.com'
                maxLength={2048}
                value={item.url}
                onChange={(e) => patch({ url: e.target.value })}
              />
            </label>
            <label className={s.check}>
              <input
                type='checkbox'
                checked={item.enabled}
                onChange={(e) => patch({ enabled: e.target.checked })}
              />
              Show link
            </label>
            <details>
              <summary>{item.start || item.end ? 'Scheduled' : 'Set a schedule'}</summary>
              <div className={s.stack}>
                <p className={s.subtle}>
                  Use your local time. Leave either end blank for no limit.
                </p>
                {(['start', 'end'] as const).map((k) => (
                  <label key={k}>
                    {k === 'start' ? 'Starts' : 'Ends'}
                    <Input
                      type='datetime-local'
                      value={localTime(item[k])}
                      onChange={(e) => {
                        const date = new Date(e.target.value);
                        patch({ [k]: isNaN(date.getTime()) ? null : date.toISOString() });
                      }}
                    />
                  </label>
                ))}
              </div>
            </details>
          </div>
        );
      })}
    </>
  );
}
