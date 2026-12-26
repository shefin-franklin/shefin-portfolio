import { UsernameField, type useUsername } from './username';
import { PalettePicker } from '../artwork/palette-picker';
import { ArtworkControls } from '../artwork/controls';
import { accountBackground, defaultPalette, defaultLogo, type Logo } from '#shared/profile-art';
import { accountRequest, type Profile as Account } from '../authentication/account/api';
import { Icons } from '@/components/icons';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { typefaces, maxLinks, type BioPage, type BioLink } from '#shared/bio';
import s from './bio.module.css';

type Fields = { page: BioPage; update: (patch: Partial<BioPage>) => void };

export function Profile({
  page,
  update,
  host,
  check,
  member,
  accountMark,
  setBusy
}: Fields & {
  host: string;
  check: ReturnType<typeof useUsername>;
  member?: string;
  accountMark?: Logo;
  setBusy: (value: boolean) => void;
}) {
  async function copyArtwork() {
    const account = await accountRequest<Account>('/api/auth/me');
    if (account.member !== member) throw Error();
    // Only copy the selected media. Private account text stays out of the draft.
    return {
      photo: account.photo,
      palette: account.palette ?? defaultPalette,
      logoColor: account.logoColor ?? '',
      logo: account.logo ?? defaultLogo(account.name),
      background: account.background ?? accountBackground,
      banner: account.banner ?? ''
    };
  }
  return (
    <>
      <ArtworkControls
        value={page}
        accountMark={accountMark}
        update={update}
        setBusy={setBusy}
        importArtwork={member ? copyArtwork : undefined}
      />
      <UsernameField
        value={page.handle}
        change={(handle) => update({ handle })}
        host={host}
        check={check}
      />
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
        Anyone can see a published page. Keep personal details private. Change your username here
        when publishing or from My account.
      </p>
    </>
  );
}

export function Appearance({ page, update }: Fields) {
  return (
    <>
      <PalettePicker value={page.palette} onChange={(palette) => update({ palette })} />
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
            <Button
              variant='outline'
              type='button'
              disabled={links.length >= maxLinks}
              onClick={() =>
                update({
                  links: links.toSpliced(i + 1, 0, {
                    ...item,
                    id: crypto.randomUUID(),
                    enabled: false,
                    start: null,
                    end: null
                  })
                })
              }
            >
              Duplicate as hidden link
            </Button>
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
