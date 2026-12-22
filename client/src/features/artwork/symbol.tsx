import { defaultLogo, initials, type Logo } from '#shared/profile-art';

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
  return (
    <svg width={size} height={size} viewBox='0 0 48 48' fill={ink} aria-hidden>
      {kind === 'brand' ? (
        <path d='M44 5H16L4 17v4l8 8h20l-8 8H12L4 45h28l12-12v-4l-8-8H16l8-8h12z' />
      ) : kind === 'prism' ? (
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
