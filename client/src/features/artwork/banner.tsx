import Image from 'next/image';
import type { Artwork } from '#shared/profile-art';
import { Landscape } from '../bio/landscape';
import { Orbit } from './orbit';
import s from './artwork.module.css';

export function Banner({ banner, background = 'orbit' }: Pick<Artwork, 'banner' | 'background'>) {
  return (
    <div className={s.cover} aria-hidden data-style={background}>
      {banner ? (
        <Image src={banner} width={960} height={320} unoptimized alt='' />
      ) : background === 'twilight' ? (
        <Image src='/profile-twilight.svg' width={720} height={240} unoptimized alt='' />
      ) : background === 'orbit' ? (
        <Orbit />
      ) : background === 'landscape' ? (
        <Landscape />
      ) : null}
    </div>
  );
}
