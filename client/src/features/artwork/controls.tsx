import { LoadingRing } from '@/components/loading-ring';
import Image from 'next/image';
import { useState, useRef, type Ref } from 'react';
import { Button } from '@/components/ui/button';
import { Icons } from '@/components/icons';
import {
  logos,
  accountBackground,
  isLetter,
  type Logo,
  defaultLogo,
  backgrounds,
  photoLimit,
  bannerLimit,
  type Artwork
} from '#shared/profile-art';
import { logoStyle } from './colours';
import { Banner } from './banner';
import { SymbolArt } from './symbol';
import s from './artwork.module.css';

type Part = 'banner' | 'photo';
const labels = {
  brand: 'S mark',
  bloom: 'Bloom',
  prism: 'Prism',
  initials: 'Initials',
  twilight: 'Twilight lake',
  orbit: 'Orbit',
  landscape: 'Landscape',
  gradient: 'Gradient',
  plain: 'Plain'
};
const accept = 'image/jpeg,image/png,image/webp';

// Crop in the browser so the server only receives a compact image.
// Re-encoding also removes EXIF location data and any animation.
async function crop(file: File, part: Part) {
  if (file.size > 2 * 1024 * 1024 || !accept.split(',').includes(file.type)) throw Error();
  const bitmap = await createImageBitmap(file);
  try {
    const ratio = part === 'banner' ? 3 : 1;
    const width = Math.min(bitmap.width, bitmap.height * ratio);
    const height = width / ratio;
    const canvas = document.createElement('canvas');
    const limit = part === 'banner' ? bannerLimit : photoLimit;
    for (const size of part === 'banner' ? [960, 768, 540, 360, 240] : [240, 192, 128]) {
      canvas.width = Math.max(1, Math.min(size, width));
      canvas.height = Math.max(1, Math.round(canvas.width / ratio));
      const context = canvas.getContext('2d');
      if (!context) throw Error();
      context.imageSmoothingQuality = 'high';
      context.drawImage(
        bitmap,
        (bitmap.width - width) / 2,
        (bitmap.height - height) / 2,
        width,
        height,
        0,
        0,
        canvas.width,
        canvas.height
      );
      const encoded = canvas.toDataURL('image/webp', 0.86);
      if (encoded.length <= limit && /^data:image\/(webp|png);base64,/.test(encoded))
        return encoded;
    }
    throw Error();
  } finally {
    bitmap.close();
  }
}

type Props = {
  value: Artwork & { name: string };
  update: (changes: Partial<Artwork>) => void;
  setBusy: (busy: boolean) => void;
  accountMark?: Logo;
  bannerRef?: Ref<HTMLDivElement>;
  importArtwork?: () => Promise<Artwork>;
};
export function ArtworkControls({
  value,
  update,
  setBusy,
  importArtwork,
  accountMark,
  bannerRef
}: Props) {
  const initial = defaultLogo(value.name);
  const style = logoStyle(value);
  const selected = value.logo ?? initial;
  // Keep a saved mark selectable when the display name or account name differs.
  const choices = new Set([accountMark ?? initial, initial, ...logos, selected]);
  const [error, fail] = useState('');
  const [notice, inform] = useState<React.ReactNode>();
  const photo = useRef<HTMLInputElement>(null);
  const banner = useRef<HTMLInputElement>(null);
  function choose(changes: Partial<Artwork>) {
    fail('');
    inform('');
    update(changes);
  }
  async function processImage(part: Part, file: File) {
    setBusy(true);
    fail('');
    inform(
      <>
        <LoadingRing /> Preparing image…
      </>
    );
    try {
      const data = await crop(file, part);
      choose({ [part]: data });
    } catch {
      inform('');
      fail('Choose a valid JPEG, PNG or WebP up to 2 MB.');
    } finally {
      setBusy(false);
    }
  }
  function upload(part: Part) {
    const input = part === 'banner' ? banner : photo;
    const title = part === 'banner' ? 'banner' : 'logo';
    return (
      <div className={s.line}>
        <input
          type='file'
          hidden
          ref={input}
          accept={accept}
          aria-label={part === 'banner' ? 'Banner image' : 'Profile photo'}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void processImage(part, file);
          }}
        />
        {value[part] && (
          <Button type='button' size='sm' variant='ghost' onClick={() => choose({ [part]: '' })}>
            Remove {title}
          </Button>
        )}
        <Button type='button' size='sm' variant='outline' onClick={() => input.current?.click()}>
          <Icons.upload />
          {value[part] ? 'Replace' : 'Upload'} {title}
        </Button>
      </div>
    );
  }
  return (
    <div className={s.editor}>
      <div className={s.group}>
        <div className={s.line}>
          <strong>
            {value.photo && (
              <Image
                className={s.thumbnail}
                unoptimized
                width={42}
                height={42}
                src={value.photo}
                alt='Selected logo'
              />
            )}
            Profile logo
          </strong>
          {upload('photo')}
        </div>
        <div className={s.choices} role='group' aria-label='Logo style'>
          {Array.from(choices, (logo) => {
            const label = isLetter(logo) ? logo + ' mark' : labels[logo];
            return (
              <button
                key={logo}
                type='button'
                className={s.previewLogo}
                style={style}
                title={label}
                aria-label={label}
                aria-pressed={!value.photo && logo === selected}
                onClick={() => choose({ logo, photo: '' })}
              >
                <SymbolArt logo={logo} name={value.name} />
              </button>
            );
          })}
        </div>
        <div className={s.line}>
          <strong>Logo background</strong>
          <div className={s.line}>
            <label className={s.colour}>
              <input
                type='color'
                aria-label='Logo background colour'
                value={style.backgroundColor}
                onChange={(e) => choose({ logoColor: e.target.value })}
              />
              {style.backgroundColor.toUpperCase()}
            </label>
            <Button
              type='button'
              variant='outline'
              size='sm'
              aria-pressed={!value.logoColor}
              onClick={() => choose({ logoColor: '' })}
            >
              {value.logoColor ? 'Match theme' : 'Auto'}
            </Button>
          </div>
        </div>
      </div>
      <div className={s.group}>
        <div className={s.line}>
          <strong>
            {value.banner && (
              <Image
                className={s.thumbnail}
                unoptimized
                width={126}
                height={42}
                src={value.banner}
                alt='Selected banner'
              />
            )}
            Banner
          </strong>
          {upload('banner')}
        </div>
        <div
          ref={bannerRef}
          tabIndex={-1}
          className={s.choices + ' ' + s.banners}
          role='group'
          aria-label='Banner style'
        >
          {backgrounds.map((background) => (
            <button
              key={background}
              type='button'
              title={labels[background]}
              aria-label={labels[background]}
              aria-pressed={!value.banner && background === (value.background ?? accountBackground)}
              onClick={() => choose({ background, banner: '' })}
            >
              <Banner palette={value.palette} background={background} />
            </button>
          ))}
        </div>
      </div>
      <span className={s.hint}>
        JPEG, PNG or WebP up to 2 MB. Photos are cropped to a square and banners to 3:1.
      </span>
      {importArtwork && (
        <Button
          variant='outline'
          type='button'
          onClick={async () => {
            inform(
              <>
                <LoadingRing /> Loading artwork…
              </>
            );
            fail('');
            setBusy(true);
            try {
              choose(await importArtwork());
              inform('Account artwork copied. Publish to share it.');
            } catch {
              inform('');
              fail('Could not load your artwork. Check your account and try again.');
            } finally {
              setBusy(false);
            }
          }}
        >
          Copy my account logo and banner
        </Button>
      )}
      {error && (
        <span className={s.error} role='alert'>
          {error}
        </span>
      )}
      {notice && (
        <span className={s.hint} role='status'>
          {notice}
        </span>
      )}
    </div>
  );
}
