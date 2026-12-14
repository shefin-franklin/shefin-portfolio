import { Icons } from '@/components/icons';
import styles from './collection.module.css';

import type { Entry } from './entries';
export function Cover({ kind = 'code' }: { kind?: Entry['cover'] }) {
  const Icon = { code: Icons.code, workspace: Icons.dashboard, mail: Icons.lock }[kind];
  return (
    <div className={styles.cover} aria-hidden>
      <svg viewBox='0 0 320 160' fill='none' stroke='currentColor' strokeWidth='1.25'>
        <g opacity='.35' strokeDasharray='4 5'>
          <path d='M0 44H67L103 80H217L253 44H320M0 116H67L103 80M217 80L253 116H320' />
          <circle cx='160' cy='80' r='70' />
        </g>
        <g fill='var(--panel)' stroke='var(--line)'>
          {[44, 116].map((y) => (
            <g key={y}>
              <circle cx='67' cy={y} r='5' />
              <circle cx='253' cy={y} r='5' />
            </g>
          ))}
        </g>
        {kind === 'workspace' ? (
          <g fill='var(--bg)' stroke='var(--primary)'>
            {[0, 1, 2].map((n) => (
              <rect
                key={n}
                x={107 + n * 9}
                y={53 - n * 9}
                width='88'
                height='74'
                rx='12'
                fill={n === 2 ? 'var(--primary)' : undefined}
              />
            ))}
            <Icon
              x={149}
              y={52}
              width={40}
              height={40}
              stroke={1.6}
              color='var(--primary-foreground)'
            />
          </g>
        ) : kind === 'mail' ? (
          <g stroke='var(--primary)' strokeLinejoin='round'>
            <path fill='var(--bg)' d='M108 65L160 27L212 65V125H108Z' />
            <rect x='122' y='41' width='76' height='75' rx='8' fill='var(--primary)' />
            <Icon x={144} y={48} width={32} height={32} color='var(--primary-foreground)' />
            <path fill='var(--panel)' d='M108 65L160 99L212 65V125H108Z' />
            <path d='M108 125L149 92M212 125L171 92' />
          </g>
        ) : (
          <g transform='rotate(-6 160 80)'>
            <rect
              x='97'
              y='35'
              width='126'
              height='90'
              rx='12'
              fill='var(--primary)'
              stroke='none'
            />
            <g fill='var(--primary-foreground)' stroke='none'>
              {[111, 119, 127].map((x) => (
                <circle key={x} cx={x} cy='46' r='2' />
              ))}
            </g>
            <path d='M97 56H223' stroke='var(--primary-foreground)' opacity='.35' />
            <Icon
              x={138}
              y={68}
              width={44}
              height={44}
              stroke={1.6}
              color='var(--primary-foreground)'
            />
          </g>
        )}
      </svg>
    </div>
  );
}
