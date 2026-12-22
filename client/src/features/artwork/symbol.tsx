import { letters } from './letters';
import { defaultLogo, isLetter, initials, type Logo } from '#shared/profile-art';

// Shared paths keep the small header icon and the large social card consistent.
export function SymbolArt({
  logo,
  name,
  ink = 'currentColor',
  size = '68%'
}: {
  logo?: Logo;
  name: string;
  ink?: string;
  size?: string | number;
}) {
  const kind = logo ?? defaultLogo(name);
  if (kind === 'initials') return <>{initials(name)}</>;
  if (kind === 'brand' || isLetter(kind)) {
    const glyph = kind === 'brand' ? 'S' : kind;
    const path = letters[glyph];
    // Leave other scripts to the native text renderer.
    if (!path) return <>{glyph}</>;
    return (
      <svg width={size} height={size} viewBox='0 0 24 24' fill={ink} aria-hidden>
        <path d={path} fillRule='evenodd' />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox='0 0 48 48' fill={ink} aria-hidden>
      {kind === 'prism' ? (
        <path
          fillRule='evenodd'
          d='M24 1 47 24 24 47 1 24Zm0 9L10 24l14 14 14-14Zm0 6 8 8-8 8-8-8Z'
        />
      ) : (
        Array.from({ length: 10 }, (_, i) => (
          <ellipse
            key={i}
            transform={'rotate(' + i * 36 + ' 24 24)'}
            cx='24'
            cy='12'
            rx='4.2'
            ry='10.8'
          />
        ))
      )}
    </svg>
  );
}
