import Link from 'next/link';
import { Icons } from '@/components/icons';
import { siteOrigin } from '@/lib/site-origin';
import { catalog, tools, type Studio } from './catalog';
import s from './studio.module.css';
import type { ReactNode } from 'react';

const hub = {
  title: 'Everyday tools',
  description: 'Prepare documents, format photos and create shareable files in your browser.'
};
export async function metadataFor(id?: Studio) {
  const { title, description } = id ? catalog[id] : hub;
  const url = (await siteOrigin()) + '/tools' + (id ? '/' + id : '');
  return {
    title,
    description,
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: { title, description, url }
  };
}

export function Frame({ id, children }: { id?: Studio; children?: ReactNode }) {
  const { title, description } = id ? catalog[id] : hub;
  return (
    <main className={s.studio}>
      <Link className={s.back} href={id ? '/tools' : '/projects'}>
        ← {id ? 'All tools' : 'Projects'}
      </Link>
      <h1>{title}</h1>
      <p className={s.lead}>{description}</p>
      {id ? (
        children
      ) : (
        <div className={s.directory}>
          {tools.map((key) => {
            const tool = catalog[key];
            const Icon = Icons[tool.icon];
            return (
              <Link key={key} href={'/tools/' + key} prefetch={false} className={s.tile}>
                <div className={s.row}>
                  <span className={s.icon}>
                    <Icon size={28} />
                  </span>
                  <Icons.arrowRight size={20} />
                </div>
                <h2>{tool.title}</h2>
                <p>{tool.description}</p>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
