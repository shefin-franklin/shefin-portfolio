import { ListTable } from './list-table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Report, Row, date, useChange, localTime } from './shared';

type ScheduleInfo = {
  window?: { start: string; end: string };
  revision: number;
  maintenance: boolean;
  entries: { title: string; section: string; at: string }[];
};
export function Schedule() {
  const change = useChange();
  return (
    <Report<ScheduleInfo> path='schedule' interval={15000}>
      {({ revision, window: period, maintenance, entries }) => (
        <>
          <Row
            title={maintenance ? 'Maintenance active' : 'Site live'}
            note={
              period ? date(period.start) + ' – ' + date(period.end) : 'No maintenance scheduled.'
            }
          >
            {period && (
              <Button
                variant='outline'
                disabled={change.isPending}
                onClick={() =>
                  change.mutate({
                    path: 'schedule',
                    body: { revision, window: null },
                    message: 'Schedule cleared'
                  })
                }
              >
                {maintenance ? 'End maintenance' : 'Cancel schedule'}
              </Button>
            )}
          </Row>
          {!maintenance && (
            <form
              key={period && period.start + period.end}
              className='flex flex-wrap items-end gap-3 py-5'
              onSubmit={(event) => {
                event.preventDefault();
                const fields = new FormData(event.currentTarget);
                const iso = (name: string) => new Date(String(fields.get(name))).toISOString();
                change.mutate({
                  path: 'schedule',
                  body: { revision, window: { start: iso('start'), end: iso('end') } },
                  message: 'Maintenance scheduled'
                });
              }}
            >
              <label htmlFor='start'>
                Start
                <Input
                  id='start'
                  type='datetime-local'
                  max='9999-12-31T23:59'
                  name='start'
                  defaultValue={localTime(period?.start)}
                  required
                />
              </label>
              <label htmlFor='end'>
                End
                <Input
                  id='end'
                  type='datetime-local'
                  max='9999-12-31T23:59'
                  name='end'
                  defaultValue={localTime(period?.end)}
                  required
                />
              </label>
              <Button type='submit' disabled={change.isPending}>
                Schedule maintenance
              </Button>
            </form>
          )}
          <Row
            title='Scheduled publishing'
            note='Choose a time in the blog or project editor. Only approved entries appear here.'
          />
          <div className='pt-4'>
            <ListTable
              label='Scheduled entries'
              oldestFirst
              primary='Entry'
              time='Publish at'
              state='Section'
              empty='No upcoming publications.'
              items={entries.map(({ title, section, at }, i) => ({
                id: section + i,
                title,
                at,
                status: section === 'blog' ? 'Blog' : 'Projects'
              }))}
            />
          </div>
        </>
      )}
    </Report>
  );
}
const labels = {
  missing: '404 · Page not found',
  error: '500 · Unexpected error',
  maintenance: 'Maintenance'
};
type Screen = keyof typeof labels;
export function Screens() {
  const change = useChange();
  return (
    <Report<Partial<Record<Screen, { title: string; description: string }>>> path='screens'>
      {(data) => (
        <form
          className='max-w-2xl space-y-6'
          onSubmit={(event) => {
            event.preventDefault();
            const values = new FormData(event.currentTarget);
            const body = Object.fromEntries(
              Object.keys(labels).map((key) => [
                key,
                { title: values.get(key), description: values.get(key + 'Text') }
              ])
            );
            change.mutate({ path: 'screens', body, method: 'PUT', message: 'Screen text saved' });
          }}
        >
          {(Object.keys(labels) as Screen[]).map((key) => (
            <fieldset className='space-y-3' key={key}>
              <legend className='mb-2 font-medium'>{labels[key]}</legend>
              <label htmlFor={key} className='block'>
                Heading
                <Input id={key} name={key} defaultValue={data[key]?.title} maxLength={90} />
              </label>
              <label htmlFor={key + 'Text'} className='block'>
                Message
                <Textarea
                  id={key + 'Text'}
                  name={key + 'Text'}
                  defaultValue={data[key]?.description}
                  maxLength={320}
                />
              </label>
            </fieldset>
          ))}
          <Button type='submit' disabled={change.isPending}>
            Save text
          </Button>
        </form>
      )}
    </Report>
  );
}
