import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Report, Row, date, useChange } from './shared';
import type { Portfolio } from '../../../server/src/portfolio-schema';

type Item = { section: string; slug: string; title: string; id: number; at: string };
type History = { revision: number; snapshots: { id: number; at: string }[]; open: string[] };
function Restore({
  revision,
  id,
  section,
  slug
}: {
  revision: number;
  id: number;
  section?: string;
  slug?: string;
}) {
  const change = useChange();
  return (
    <Button
      variant='outline'
      disabled={change.isPending}
      onClick={() => {
        if (
          window.confirm(
            section
              ? 'Restore this version as a draft? This replaces and unpublishes any current entry at the same address.'
              : 'Replace the profile, blog and projects with this version immediately? Maintenance settings stay unchanged.'
          )
        )
          change.mutate({
            path: 'history/' + id,
            body: { revision, section, slug },
            message: 'Version restored'
          });
      }}
    >
      {section ? 'Restore as draft' : 'Restore entire version'}
    </Button>
  );
}
export function Bin() {
  return (
    <Report<{ revision: number; items: Item[] }> path='bin'>
      {({ revision, items }) =>
        items.length
          ? items.map((item) => (
              <Row
                key={item.section + item.slug}
                title={item.title}
                note={'/' + item.section + '/' + item.slug + ' · ' + date(item.at)}
              >
                <Restore {...item} revision={revision} />
              </Row>
            ))
          : 'No deleted entries in retained backups.'
      }
    </Report>
  );
}
export function Versions() {
  const [selected, setSelected] = useState<number>();
  return (
    <Report<History> path='history'>
      {({ revision, snapshots, open }) => (
        <>
          <Row
            title={'Current version ' + revision}
            note={
              open.length
                ? 'Resolve open reviews before restoring affected sections.'
                : 'Choose a backup to review entries or download a copy.'
            }
          />
          {!snapshots.length && (
            <p className='pt-4'>Your first backup will appear after a change.</p>
          )}
          {selected !== undefined ? (
            <>
              <Row title={'Version ' + selected}>
                <Button variant='ghost' onClick={() => setSelected(undefined)}>
                  All versions
                </Button>
                <a
                  className='underline'
                  href={'/api/admin/tools/history/' + selected}
                  download={'portfolio-' + selected + '.json'}
                >
                  Download JSON
                </a>
                <Restore id={selected} revision={revision} />
              </Row>
              <Report<{ site: Portfolio }> path={'history/' + selected}>
                {({ site }) => (
                  <>
                    <Row title={site.name} note={site.bio} />
                    {(['blog', 'projects'] as const).map((section) =>
                      site[section].map((e) => (
                        <Row
                          key={section + e.slug}
                          title={e.title}
                          note={'/' + section + '/' + e.slug}
                        >
                          <details className='basis-full'>
                            <summary className='cursor-pointer'>View content</summary>
                            <p className='my-3 whitespace-pre-wrap'>
                              {e.summary + '\n\n' + e.content}
                            </p>
                          </details>
                          <Restore
                            id={selected}
                            revision={revision}
                            section={section}
                            slug={e.slug}
                          />
                        </Row>
                      ))
                    )}
                  </>
                )}
              </Report>
            </>
          ) : (
            snapshots.map((s) => (
              <Row key={s.id} title={'Version ' + s.id} note={date(s.at)}>
                <Button variant='outline' onClick={() => setSelected(s.id)}>
                  View backup
                </Button>
              </Row>
            ))
          )}
        </>
      )}
    </Report>
  );
}
