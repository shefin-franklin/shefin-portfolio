import { defaultPalette, type Palette } from '#shared/profile-art';
import { colours } from './colours';

// Each instance gets its own gradient and shape IDs so thumbnails and the
// live card can coexist. Share cards render in a separate SVG document.
export function Twilight({
  palette = defaultPalette,
  id,
  share = false
}: {
  palette?: Palette;
  id: string;
  share?: boolean;
}) {
  const { land, hill, ridge, sky, sun } = colours(palette);
  const original = palette === defaultPalette;
  return (
    <svg
      aria-hidden
      viewBox='0 0 720 240'
      width={share ? 1200 : 720}
      height={share ? 400 : 240}
      preserveAspectRatio='xMidYMid slice'
    >
      <defs>
        <linearGradient id={id + '-sky'} x2='0%' y2='100%'>
          <stop stopColor={original ? '#202951' : land} />
          <stop offset='.34' stopColor={original ? '#55558e' : hill} />
          <stop offset='.65' stopColor={original ? '#c387aa' : sky} />
          <stop offset='.86' stopColor={original ? '#ffac87' : ridge} />
          <stop offset='1' stopColor={original ? '#ffe0ab' : sun} />
        </linearGradient>
        <radialGradient id={id + '-halo'}>
          <stop stopColor={original ? '#ffcc8c' : sun} stopOpacity='.75' />
          <stop offset='1' stopColor={original ? '#ffa779' : ridge} stopOpacity='0' />
        </radialGradient>
        <linearGradient id={id + '-water'} x2='0%' y2='100%'>
          <stop stopColor={original ? '#ffa782' : sky} />
          <stop offset='.42' stopColor={original ? '#bc799d' : ridge} />
          <stop offset='1' stopColor={original ? '#424978' : hill} />
        </linearGradient>
        <path
          id={id + '-pine'}
          d='M0 0 -7 20 -4 19 -12 33 -7 32 -17 48 -10 46 -21 63 -11 60 -25 79 -2 74V86H2V74L25 79 11 60 21 63 10 46 17 48 7 32 12 33 4 19 7 20Z'
        />
        <path id={id + '-star'} d='M0-7Q.7-.7 5 0Q.7.7 0 7Q-.7.7-5 0Q-.7-.7 0-7' />
      </defs>
      <path fill={'url(#' + id + '-sky)'} d='M0 0H720V177H0Z' />
      <circle cx='507' cy='115' r='172' fill={'url(#' + id + '-halo)'} />
      <g fill={original ? '#fff4cc' : sun}>
        <path d='M77 37h3v3h-3zM118 60h2v2h-2zM152 18h2v2h-2zM248 57h2v2h-2zM337 24h3v3h-3zM378 74h2v2h-2zM450 34h2v2h-2zM553 21h2v2h-2zM618 45h3v3h-3zM661 62h2v2h-2zM48 69h2v2h-2zM215 27h2v2h-2zM315 56h2v2h-2zM588 73h2v2h-2z' />
        <use href={'#' + id + '-star'} x='180' y='47' />
        <use href={'#' + id + '-star'} x='420' y='54' />
        <use href={'#' + id + '-star'} x='584' y='36' />
        <path d='M233 52 317 13 237 55Z' opacity='.85' />
        <circle cx='507' cy='115' r='46' opacity='.12' />
        <circle cx='507' cy='115' r='37' />
      </g>
      <g fill={original ? '#ffd5aa' : sun} opacity='.66'>
        <path d='M77 94 142 90 172 94ZM340 103 421 99 497 103ZM529 92 605 88 638 92ZM399 113 482 111 447 114ZM264 77 310 75 338 77Z' />
      </g>
      {/* Keep the horizon clear beside the centred profile mark. */}
      <path
        fill={original ? '#a86782' : ridge}
        d='M0 95 94 113 137 87 202 135 241 117 302 147 368 119 405 143 445 129 493 149 546 127 587 131 639 90 720 121V181H0Z'
      />
      <path
        fill={original ? '#655583' : hill}
        d='M0 102 72 139 131 116 159 124 234 77 273 104 296 94 352 137 392 152 439 133 483 158 545 142 572 119 596 112 628 87 665 115 720 87V180H0Z'
      />
      <path
        fill={original ? '#f7b8a6' : sky}
        d='M179 112 234 77 273 104 296 94 334 123 299 106 292 110 294 100 270 112 247 98 253 111 232 89 209 108 214 99ZM596 112 628 87 661 112 630 97 637 110 622 100Z'
      />
      <path
        opacity={original ? 1 : 0.65}
        fill={original ? '#3d416f' : land}
        d='M0 82 87 117 140 140 185 132 226 146 272 131 309 151 367 158 392 153 463 174 527 168 570 141 631 129 677 102 720 72V179H0Z'
      />
      <path fill={'url(#' + id + '-water)'} d='M0 174H720V240H0Z' />
      <path
        fill={original ? '#ffdb9b' : sun}
        d='M448 174H565L525 178H468ZM471 183 537 181 526 185H486ZM484 190H530L513 193ZM470 198 524 196 503 200ZM489 206H515L510 209ZM484 215H519L498 218Z'
      />
      <path
        fill={original ? '#ffbea3' : sky}
        d='M102 179H280L170 182ZM167 190H271L235 192ZM372 186H434L414 188ZM400 203H457L432 206ZM539 193H627L580 196ZM261 210H312L294 212Z'
      />
      <path
        opacity={original ? 1 : 0.75}
        fill={original ? '#272f58' : land}
        d='M0 120Q74 115 155 155L243 171 276 177H0ZM720 110 644 139 596 161 535 176H720Z'
      />
      <g fill={original ? '#141d38' : land}>
        <path d='M0 151 91 161 151 187 253 215 291 240H0ZM720 139 661 168 640 188 600 195 563 217 476 240H720Z' />
        <use href={'#' + id + '-pine'} transform='translate(12 37) scale(1.95)' />
        <use href={'#' + id + '-pine'} transform='translate(56 68) scale(1.42)' />
        <use href={'#' + id + '-pine'} transform='translate(87 108) scale(.93)' />
        <use href={'#' + id + '-pine'} transform='translate(108 121) scale(.78)' />
        <use href={'#' + id + '-pine'} transform='translate(188 137) scale(.85)' />
        <use href={'#' + id + '-pine'} transform='translate(213 165) scale(.61)' />
        <use href={'#' + id + '-pine'} transform='translate(709 54) scale(1.6)' />
        <use href={'#' + id + '-pine'} transform='translate(674 81) scale(1.27)' />
        <use href={'#' + id + '-pine'} transform='translate(639 127) scale(.9)' />
        <use href={'#' + id + '-pine'} transform='translate(605 138) scale(.79)' />
        <use href={'#' + id + '-pine'} transform='translate(579 167) scale(.68)' />
        <path d='M119 181 139 158H167L184 181H177V199L124 184V181ZM161 154H167V165H161Z' />
      </g>
      <path
        fill={original ? '#ffcb7a' : sun}
        d='M137 175H143V183H137ZM153 178H158V185H153ZM163 178H168V185H163Z'
      />
    </svg>
  );
}
