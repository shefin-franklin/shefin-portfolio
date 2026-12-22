import { useState } from 'react';
import { useAppForm } from '@/lib/form';
import { Button } from '@/components/ui/button';
import { handlePattern, type BioReport } from '#shared/bio';
import { Report, Row, useChange } from './shared';

export function Bios() {
  const [handle, setHandle] = useState('');
  const change = useChange();
  const form = useAppForm({
    defaultValues: { search: '' },
    onSubmit: ({ value }) => setHandle(value.search.trim().replace(/^@/, '').toLowerCase())
  });
  return (
    <>
      <form
        className='flex flex-wrap items-end gap-3 pb-4'
        onSubmit={(e) => {
          e.preventDefault();
          void form.handleSubmit();
        }}
      >
        <form.AppField name='search'>
          {(field) => <field.TextField label='Username' placeholder='@username' />}
        </form.AppField>
        <Button type='submit'>Find page</Button>
        {handle && (
          <Button
            type='button'
            variant='outline'
            onClick={() => {
              form.reset();
              setHandle('');
            }}
          >
            Show queue
          </Button>
        )}
      </form>
      {handle && !handlePattern.test(handle) ? (
        <p role='alert'>Enter a complete username.</p>
      ) : (
        <Report<BioReport[]> path={handle ? 'bios?handle=' + handle : 'bios'} showEmpty>
          {(rows) =>
            rows.length ? (
              rows.map((row) => {
                const { handle, version, reports } = row;
                function act(action: 'hide' | 'restore' | 'dismiss') {
                  change.mutate({
                    path: 'bios',
                    body: { action, handle, version, reports },
                    message: 'Review saved.'
                  });
                }
                return (
                  <Row
                    key={handle}
                    title={
                      row.published && !row.blocked ? (
                        <a
                          className='underline'
                          target='_blank'
                          rel='noreferrer'
                          href={'/u/' + handle}
                        >
                          @{handle} ↗
                        </a>
                      ) : (
                        '@' + handle
                      )
                    }
                    note={[
                      row.name,
                      row.blocked ? 'Hidden' : row.published ? 'Published' : 'Offline',
                      reports ? reports + ' reports · Latest reason: ' + row.reason : null
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  >
                    {!!reports && (
                      <Button
                        variant='outline'
                        disabled={change.isPending}
                        onClick={() => act('dismiss')}
                      >
                        Dismiss reports
                      </Button>
                    )}
                    <Button
                      variant='outline'
                      disabled={change.isPending}
                      onClick={() => act(row.blocked ? 'restore' : 'hide')}
                    >
                      {row.blocked ? 'Restore page' : 'Hide page'}
                    </Button>
                  </Row>
                );
              })
            ) : (
              <p>{handle ? 'No matching page.' : 'No reported or hidden pages.'}</p>
            )
          }
        </Report>
      )}
    </>
  );
}
