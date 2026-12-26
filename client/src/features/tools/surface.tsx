import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { Icons } from '@/components/icons';
import { directory, type ToolId } from '../studio/catalog';
import s from './surface.module.css';

export function ToolSurface({ className = '', ...props }: ComponentProps<'main'>) {
  return <main className={s.surface + ' ' + className} {...props} />;
}

export function ToolIcon({ id }: { id: ToolId }) {
  const Icon = Icons[directory[id].icon];
  return (
    <span className={s.icon} aria-hidden>
      <Icon size={26} stroke={1.85} />
    </span>
  );
}

export function ToolHeader({
  id,
  title,
  subtitle,
  back,
  children
}: {
  id: ToolId;
  title?: string;
  subtitle?: ReactNode;
  back?: { href: string; label: string };
  children?: ReactNode;
}) {
  const tool = directory[id];
  return (
    <div className={s.heading}>
      <Link className={s.back} href={back?.href ?? '/tools'}>
        <Icons.chevronLeft size={16} aria-hidden />
        {back?.label ?? 'All tools'}
      </Link>
      <div className={s.line}>
        <div className={s.identity}>
          <ToolIcon id={id} />
          <div>
            <h1>{title ?? tool.title}</h1>
            <div className={s.subtitle}>{subtitle ?? tool.description}</div>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
