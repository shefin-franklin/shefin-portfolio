import collection from '../portfolio/collection.module.css';
import { Directory } from './directory';
import { siteOrigin } from '@/lib/site-origin';
import { ToolSurface, ToolHeader } from '../tools/surface';
import { directory, toolPath, type Studio } from './catalog';
import s from './studio.module.css';
import type { ReactNode } from 'react';

const hub = {
  title: 'Tools',
  description: 'Create documents, edit images, manage events and share your work.'
};
export async function metadataFor(id?: Studio) {
  const { title, description } = id ? directory[id] : hub;
  const url = (await siteOrigin()) + (id ? toolPath(id) : '/tools');
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: { title, description, url }
  };
}

export function Frame({
  id,
  children,
  subtitle
}: {
  id?: Studio;
  children?: ReactNode;
  subtitle?: string;
}) {
  return (
    <ToolSurface className={id ? s.studio : collection.page}>
      {id ? (
        <>
          <ToolHeader id={id} subtitle={subtitle} />
          {children}
        </>
      ) : (
        <Directory {...hub} />
      )}
    </ToolSurface>
  );
}
