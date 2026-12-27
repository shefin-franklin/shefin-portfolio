import type { ToolId } from './catalog';
import s from './studio.module.css';

// Small theme-aware illustrations for the three lead applications.
export function ToolArt({ id }: { id: ToolId }) {
  if (id !== 'eventforge' && id !== 'resume' && id !== 'image') return null;
  return (
    <div className={s.art} aria-hidden>
      <svg
        viewBox='0 0 240 118'
        fill='none'
        stroke='currentColor'
        strokeWidth='2'
        strokeLinecap='round'
        strokeLinejoin='round'
      >
        {id === 'eventforge' && (
          <g transform='rotate(-10 120 60)'>
            <rect
              x='58'
              y='25'
              width='126'
              height='68'
              rx='8'
              transform='rotate(18 120 60)'
              fill='var(--mat)'
              opacity='.5'
            />
            <path
              d='M58 25H182Q190 25 190 33V51a8 8 0 0 0 0 16V85Q190 93 182 93H58Q50 93 50 85V67a8 8 0 0 0 0-16V33Q50 25 58 25Z'
              fill='var(--panel)'
            />
            <path d='M151 27V92' strokeDasharray='3 5' />
            <path d='M81 40l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1Z' fill='currentColor' />
            <path d='M108 48h28m-28 9h19M68 80h68M162 41v36m6-36v36m4-36v36m7-36v36' />
          </g>
        )}
        {id === 'resume' && (
          <g transform='rotate(7 120 60)'>
            <rect
              x='82'
              y='14'
              width='76'
              height='92'
              rx='5'
              transform='rotate(-18 120 60)'
              fill='var(--mat)'
              opacity='.5'
            />
            <rect x='82' y='12' width='76' height='92' rx='5' fill='var(--panel)' />
            <circle cx='103' cy='33' r='11' fill='currentColor' />
            <path d='M121 30h25m-25 7h16M94 55h52m-52 9h42M94 78h52m-52 9h29' />
            <circle cx='157' cy='85' r='16' fill='var(--panel)' />
            <path d='m150 85 5 5 10-11' strokeWidth='3' />
          </g>
        )}
        {id === 'image' && (
          <g transform='rotate(-7 120 60)'>
            <rect
              x='66'
              y='21'
              width='108'
              height='76'
              rx='6'
              transform='rotate(18 120 60)'
              fill='var(--mat)'
              opacity='.5'
            />
            <rect x='66' y='21' width='108' height='76' rx='6' fill='var(--panel)' />
            <circle cx='140' cy='43' r='9' fill='currentColor' />
            <path d='m75 77 33-37 26 31 14-13 17 20v9H75Z' fill='currentColor' fillOpacity='.22' />
            <path d='M78 12v20H57m105 74V86h21' strokeWidth='3' />
          </g>
        )}
      </svg>
    </div>
  );
}
