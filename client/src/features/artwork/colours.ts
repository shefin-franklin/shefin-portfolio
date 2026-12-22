import type { CSSProperties } from 'react';
import { defaultPalette, type Artwork, type Palette } from '#shared/profile-art';

// One set of colours feeds the SVGs, CSS and server-rendered share images.
const themes = {
  twilight: ['#c387aa', '#fff4cc', '#ffac87', '#55558e', '#272f58', '#fff8ee', '#f1e9f1'],
  sunset: ['#ffbd94', '#fff0b9', '#ee9067', '#c5584b', '#6d3239', '#fff6ee', '#ffe7d6'],
  forest: ['#b4d8be', '#fdf2be', '#8bb39a', '#46816b', '#1c453b', '#f5f8ed', '#e0eedc'],
  tide: ['#9edbea', '#fff6dc', '#68adc6', '#3a769b', '#163550', '#f1f9ff', '#dceef8'],
  orchid: ['#d5c5fb', '#ffe9fd', '#b999e6', '#9170c2', '#422756', '#faf4ff', '#efe2fe'],
  ink: ['#c9c9c9', '#ffffff', '#aaaaaa', '#666666', '#252525', '#f8f8f8', '#e8e8e8']
} satisfies Record<Palette, string[]>;

export function colours(palette: Palette = defaultPalette) {
  const [sky, sun, ridge, hill, land, paper, tile] = themes[palette];
  return { sky, sun, ridge, hill, land, paper, tile };
}

export function paletteStyle(palette?: Palette): CSSProperties {
  return Object.fromEntries(
    Object.entries(colours(palette)).map(([key, colour]) => ['--' + key, colour])
  );
}

// Pick the higher-contrast black or white foreground using WCAG relative luminance.
function foreground(hex: string) {
  const [r, g, b] = [1, 3, 5].map((offset) => {
    const channel = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return (luminance + 0.05) / 0.05 > 1.05 / (luminance + 0.05) ? '#000000' : '#ffffff';
}

export function logoStyle({ palette, logoColor }: Pick<Artwork, 'palette' | 'logoColor'>) {
  const { land, paper } = colours(palette);
  return logoColor
    ? { backgroundColor: logoColor, color: foreground(logoColor) }
    : { backgroundColor: land, color: paper };
}
