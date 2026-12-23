import Image from 'next/image';
import { useId, useState } from 'react';
import { paletteStyle } from './colours';
import { Twilight } from './twilight';
import { accountBackground, type Artwork } from '#shared/profile-art';
import { Landscape } from '../bio/landscape';
import { Orbit } from './orbit';
import s from './artwork.module.css';

export function Banner({
  banner,
  background = accountBackground,
  palette,
  preload = false
}: Pick<Artwork, 'banner' | 'background' | 'palette'> & { preload?: boolean }) {
  const id = useId();
  const [failed, setFailed] = useState<string>();
  return (
    <div className={s.cover} style={paletteStyle(palette)} aria-hidden data-style={background}>
      {banner && banner !== failed ? (
        <Image
          preload={preload && banner.startsWith('https:')}
          src={banner}
          onError={() => setFailed(banner)}
          width={960}
          height={320}
          unoptimized
          alt=''
        />
      ) : background === 'twilight' ? (
        <Twilight id={id} palette={palette} />
      ) : background === 'orbit' ? (
        <Orbit />
      ) : background === 'landscape' ? (
        <Landscape />
      ) : null}
    </div>
  );
}
