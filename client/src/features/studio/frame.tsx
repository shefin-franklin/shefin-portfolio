import Link from 'next/link';
import { Icons } from '@/components/icons';
import { siteOrigin } from '@/lib/site-origin';
import { ToolSurface, ToolHeader, ToolIcon } from '../tools/surface';
import { catalog, directory, toolIds, toolPath, type Studio } from './catalog';
import s from './studio.module.css';
import type { ReactNode } from 'react';

const hub = {
  title: 'Everyday tools',
  description: 'Create documents, edit images, manage events and share your work.'
};
export async function metadataFor(id?: Studio) {
  const { title, description } = id ? catalog[id] : hub;
  const url = (await siteOrigin()) + (id ? toolPath(id) : '/tools');
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: { title, description, url }
  };
}

export function Frame({ id, children }: { id?: Studio; children?: ReactNode }) {
  return (
    <ToolSurface className={s.studio}>
      {id ? (
        <>
          <ToolHeader id={id} />
          {children}
        </>
      ) : (
        <>
          <Link className={s.back} href='/projects'>
            <Icons.chevronLeft size={16} />
            Projects
          </Link>
          <div className={s.banner}>
            <div>
              <h1>{hub.title}</h1>
              <p>{hub.description}</p>
            </div>
            <div className={s.art} aria-hidden>
              <i>
                <Icons.fileTypeDoc size={52} stroke={1.5} />
              </i>
              <i>
                <Icons.photoEdit size={52} stroke={1.5} />
              </i>
              <i>
                <Icons.calendar size={52} stroke={1.5} />
              </i>
              <Icons.sparkles size={32} />
            </div>
          </div>
          <div className={s.directory}>
            {toolIds.map((id) => {
              const tool = directory[id];
              return (
                <Link key={id} href={toolPath(id)} prefetch={false} className={s.tile}>
                  <div className={s.row}>
                    <ToolIcon id={id} />
                    <Icons.arrowRight size={20} aria-hidden />
                  </div>
                  <h2>{tool.title}</h2>
                  <p>{tool.description}</p>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </ToolSurface>
  );
}
