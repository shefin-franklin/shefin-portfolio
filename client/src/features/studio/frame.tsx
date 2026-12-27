import collection from '../portfolio/collection.module.css';
import { Directory } from './directory';
import { siteOrigin } from '@/lib/site-origin';
import { ToolSurface, ToolHeader } from '../tools/surface';
import { catalog, toolIds, toolPath, type Studio } from './catalog';
import s from './studio.module.css';
import type { ReactNode } from 'react';

const hub = {
  title: 'Everyday tools',
  description:
    toolIds.length + ' tools for study, design, engineering, documents and everyday tasks.'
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
    <ToolSurface className={id ? s.studio : collection.page}>
      {id ? (
        <>
          <ToolHeader id={id} />
          {children}
        </>
      ) : (
        <Directory {...hub} />
      )}
    </ToolSurface>
  );
}
