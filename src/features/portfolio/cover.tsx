import Image from 'next/image';
import { PostCover } from './post-cover';
import { GeneratedCover } from './generated-cover';
import { coverSeed, recommendCover, type Summary, type Entry, type Section } from './entries';
import styles from './collection.module.css';

// Shared print colours for the three project illustrations.
const ink = '#22232c';
const paper = '#fff7e4';
const coral = '#fa815e';
const mint = '#77d6bb';
const violet = '#aeabed';

function WindowFrame() {
  return (
    <>
      <rect x='75' y='33' width='180' height='108' rx='9' fill={ink} />
      <rect x='70' y='28' width='180' height='108' rx='9' fill={paper} />
      <path d='M70 47H250' />
      {[82, 91, 100].map((x, i) => (
        <circle key={x} cx={x} cy='38' r='2.5' strokeWidth='1' fill={[coral, violet, mint][i]} />
      ))}
      <path d='M225 38h13' />
    </>
  );
}

function Editor() {
  return (
    <g transform='rotate(-6 160 80)'>
      <WindowFrame />
      <rect x='78' y='54' width='164' height='74' rx='4' fill={ink} />
      <g strokeWidth='5'>
        <path d='M91 68h21m-7 13h25m-25 13h13M91 114h6' stroke={coral} />
        <path d='M122 68h28m-22 26h31' stroke={mint} />
        <path d='M140 81h31m-66 33h25' stroke={violet} />
      </g>
      <g transform='rotate(15 225 108)'>
        <rect x='192' y='81' width='69' height='54' rx='9' fill={ink} />
        <rect x='189' y='77' width='69' height='54' rx='9' fill={paper} />
        <path d='M211 96l-9 8 9 8m25-16 9 8-9 8m-9-22-7 28' strokeWidth='4' />
      </g>
    </g>
  );
}

function Workspace() {
  return (
    <g transform='rotate(5 160 80)'>
      <WindowFrame />
      <rect x='78' y='55' width='37' height='73' rx='4' fill={ink} />
      <path d='M86 66h20m-20 11h12m-12 11h18m-18 29h15' stroke={paper} strokeWidth='3' />
      {[22, 36, 27, 49, 58].map((h, i) => (
        <rect
          key={h}
          x={128 + i * 22}
          y={124 - h}
          width='14'
          height={h}
          rx='3'
          fill={[mint, violet, coral, mint, violet][i]}
        />
      ))}
      <g transform='rotate(-15 85 68)'>
        <circle cx='82' cy='77' r='31' fill={ink} />
        <circle cx='80' cy='73' r='31' fill={paper} />
        <circle cx='80' cy='73' r='22' fill={coral} />
        <path d='M80 73V51A22 22 0 0 1 102 73Z' fill={violet} />
        <circle cx='80' cy='73' r='10' fill={paper} />
      </g>
      <path d='M216 99l9 36 7-11 12 13 7-7-13-12 12-5Z' fill={paper} />
    </g>
  );
}

function Envelope() {
  return (
    <g transform='rotate(-6 160 80)'>
      <path d='M96 69l67-42 68 42v71H96Z' fill={ink} />
      <path d='M92 65l68-44 68 44v70H92Z' fill={coral} />
      <rect x='107' y='30' width='106' height='95' rx='6' fill={paper} />
      <path d='M123 49h38m-38 11h68m-68 11h53' strokeWidth='4' />
      <path d='M92 65l68 42 68-42v70H92Z' fill={mint} />
      <path d='M92 135l62-43q6-4 12 0l62 43Z' fill={paper} />
      <circle cx='210' cy='48' r='25' fill={ink} />
      <circle cx='208' cy='45' r='25' fill={mint} />
      <path d='M196 45l8 8 16-17' strokeWidth='5' />
      <path d='M66 80h13M53 92h26m-17 12h17' strokeWidth='3' />
    </g>
  );
}

type CoverItem = Entry | Summary;

export function automaticCover(section: Section, item: CoverItem, seed: number) {
  const theme = 'recommendation' in item ? item.recommendation : recommendCover(item);
  return (
    theme ?? (['tiles', 'orbit', 'waves'] as const)[(seed + Number(section === 'projects')) % 3]
  );
}

function isPrint(kind: Entry['cover']): kind is Extract<Entry['cover'], `print-${string}`> {
  return !!kind?.startsWith('print-');
}

export function coverPath(item: CoverItem) {
  if (item.coverImage) return '/api/covers/' + item.coverImage;
  const kind =
    item.cover ?? ('recommendation' in item ? item.recommendation : recommendCover(item));
  if (kind === 'studio') return '/portfolio-studio.webp';
  if (isPrint(kind)) return '/prints/' + kind.slice(6) + '.webp';
}

export function Cover({
  section,
  item,
  thumbnail = false
}: {
  section: Section;
  item: CoverItem;
  thumbnail?: boolean;
}) {
  const variant = item.coverVariant ?? 0;
  const baseSeed = 'seed' in item ? item.seed : coverSeed(item);
  const seed = (baseSeed + Math.imul(variant, 0x9e3779b9)) >>> 0;
  const filter = variant ? 'hue-rotate(' + ((variant * 137) % 360) + 'deg)' : undefined;
  const kind = item.cover ?? automaticCover(section, item, baseSeed);
  const className = thumbnail ? styles.coverThumb : styles.cover;
  if (item.coverImage || kind === 'studio' || isPrint(kind)) {
    const path = coverPath(item);
    if (path && section === 'blog' && !thumbnail)
      return (
        <Image
          unoptimized
          src={path}
          alt=''
          width={1536}
          height={768}
          className={styles.articleCover}
          style={{ filter: item.coverImage ? undefined : filter }}
        />
      );
    return (
      <div
        className={className}
        aria-hidden
        style={{
          backgroundImage: 'url(' + path + ')',
          filter: item.coverImage ? undefined : filter,
          backgroundSize: 'cover',
          backgroundPosition: 'center'
        }}
      />
    );
  }
  if (kind === 'default')
    return (
      <div className={className} aria-hidden style={{ filter, backgroundColor: '#eae5d6' }}>
        <svg viewBox='0 0 320 160' fill='none'>
          <rect x='125' y='46' width='78' height='78' rx='22' fill={ink} />
          <rect
            x='121'
            y='41'
            width='78'
            height='78'
            rx='22'
            fill={mint}
            stroke={ink}
            strokeWidth='3'
          />
          <path
            d='M149 70h22v20h-22z M149 70h-8a8 8 0 1 1 8-8z M171 70h8a8 8 0 1 0-8-8z M149 90h-8a8 8 0 1 0 8 8z M171 90h8a8 8 0 1 1-8 8z'
            stroke={ink}
            strokeWidth='4'
          />
        </svg>
      </div>
    );
  if (
    kind === 'orbit' ||
    kind === 'tiles' ||
    kind === 'waves' ||
    kind === 'database' ||
    kind === 'cloud' ||
    kind === 'network'
  )
    return (
      <div className={className} aria-hidden>
        <GeneratedCover design={kind} seed={seed} />
      </div>
    );
  if (kind === 'palette' || kind === 'links' || kind === 'landscape') {
    return (
      <div className={className} style={{ filter }} aria-hidden>
        <PostCover kind={kind} slug={item.slug} />
      </div>
    );
  }

  const Illustration = { code: Editor, workspace: Workspace, mail: Envelope }[kind];
  return (
    <div
      className={className}
      style={{
        filter,
        backgroundColor: { code: '#efad86', workspace: '#9bcfc2', mail: '#bbb6e7' }[kind]
      }}
      aria-hidden
    >
      <svg
        viewBox='0 0 320 160'
        fill='none'
        stroke={ink}
        strokeWidth='2.3'
        strokeLinecap='round'
        strokeLinejoin='round'
      >
        <path d='M36 51h14m-7-7v14m226 47h12m-6-6v12M61 124h6m-3-3v6m202-99h8m-4-4v8' />
        <Illustration />
      </svg>
    </div>
  );
}
