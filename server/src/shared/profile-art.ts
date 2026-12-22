import { z } from 'zod';

export const logos = ['brand', 'bloom', 'prism', 'initials'] as const;
export const backgrounds = ['orbit', 'landscape', 'gradient', 'plain'] as const;
export type Logo = (typeof logos)[number];
export type Background = (typeof backgrounds)[number];
export type Artwork = { logo?: Logo; background?: Background; banner?: string; photo: string };
export const defaultLogo = (name: string): Logo => (/^s/i.test(name.trim()) ? 'brand' : 'bloom');
export function initials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((word) => Array.from(word)[0])
      .join('')
      .toUpperCase() || '?'
  );
}

export const photoLimit = 100000;
export const bannerLimit = 180000;
// Restrict uploads to locally re-encoded images. Never send a URL to the
// sharing renderer or embed arbitrary user-supplied SVG in a profile.
const raster = z
  .string()
  .regex(/^(?:data:image\/(?:webp;base64,UklGR|png;base64,iVBORw0KGgo)[a-zA-Z0-9+/]+=*)?$/);
export const artworkFields = {
  photo: raster.max(photoLimit),
  banner: raster.max(bannerLimit).optional(),
  logo: z.enum(logos).optional(),
  background: z.enum(backgrounds).optional()
};
