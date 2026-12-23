import { z } from 'zod';

export const logos = ['brand', 'bloom', 'prism', 'initials'] as const;
export const accountBackground = 'twilight';
export const defaultPalette = 'twilight';
export const palettes = [defaultPalette, 'sunset', 'tide', 'orchid', 'forest', 'ink'] as const;
export type Palette = (typeof palettes)[number];
export const backgrounds = [accountBackground, 'orbit', 'landscape', 'gradient', 'plain'] as const;
const letterPattern = /^[\p{L}\p{Nd}]$/u;
const letter = z.string().regex(letterPattern).brand<'LogoLetter'>();
const logoSchema = z.union([z.enum(logos), letter]);
export type Logo = z.infer<typeof logoSchema>;
export function isLetter(logo: Logo): logo is z.infer<typeof letter> {
  return letterPattern.test(logo);
}
export type Background = (typeof backgrounds)[number];
export type Artwork = {
  palette?: Palette;
  logoColor?: string;
  logo?: Logo;
  background?: Background;
  banner?: string;
  photo: string;
};
// Store the mark, never the account name, in the public link-page draft.
// Fold accented Latin letters into the logo alphabet and skip leading decoration.
export function defaultLogo(name: string): Logo {
  const first = name
    .normalize('NFKC')
    .toUpperCase()
    .match(/[\p{L}\p{Nd}]/u)?.[0];
  if (!first) return 'bloom';
  const glyph = first.normalize('NFD').match(/^[A-Z]/)?.[0] ?? first;
  return glyph === 'S' ? 'brand' : letter.parse(glyph);
}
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
// Only the API can issue these URLs. It also verifies ownership on each save.
export const hostedArtwork =
  /^https:\/\/res\.cloudinary\.com\/[\w-]+\/image\/authenticated\/s--[\w-]{32}--\/v\d+\/portfolio\/[a-f0-9]{64}\/(?:photo|banner)\/[a-f0-9]{64}\.webp$/;
export const dashboardPhoto = z
  .union([
    z
      .string()
      .max(700000)
      .regex(/^data:image\/(webp|png);base64,[A-Za-z0-9+/]+=*$/),
    z.string().regex(hostedArtwork)
  ])
  .optional();
const raster = z
  .string()
  .regex(/^(?:data:image\/(?:webp;base64,UklGR|png;base64,iVBORw0KGgo)[a-zA-Z0-9+/]+=*)?$/);
export const artworkFields = {
  photo: raster.max(photoLimit).or(z.string().regex(hostedArtwork)),
  banner: raster.max(bannerLimit).or(z.string().regex(hostedArtwork)).optional(),
  logo: logoSchema.optional(),
  palette: z.enum(palettes).optional(),
  // Empty explicitly restores automatic matching. Omission preserves older clients' settings.
  logoColor: z
    .string()
    .regex(/^(?:#[0-9a-fA-F]{6})?$/)
    .optional(),
  background: z.enum(backgrounds).optional()
};
