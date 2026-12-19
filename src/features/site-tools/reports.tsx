import { useState } from 'react';
import { Reply, type Recipient } from './reply';
import { useSearchParams } from 'next/navigation';
import { ListTable } from './list-table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Report, Row, date, useChange } from './shared';
type HealthData = {
  diagnostics?: {
    failures: number;
    limited: number;
    recent: { at: string; requestId: string; route: string; code: string; status: number }[];
  };
  uptime: number;
  ms: number;
  database: boolean;
  mail: string;
  delivery: { at: string; accepted: boolean } | null;
};
export function Health() {
  return (
    <Report<HealthData> path='health' interval={15000}>
      {(h) => (
        <>
          <Row title='API' note={'Running for ' + Math.floor(h.uptime / 60) + ' minutes'}>
            <Badge>Online</Badge>
          </Row>
          <Row title='MongoDB' note={h.ms + ' ms to ping'}>
            <Badge variant={h.database ? 'default' : 'destructive'}>
              {h.database ? 'Connected' : 'Unavailable'}
            </Badge>
          </Row>
          <Row
            title='Mailtrap'
            note={
              h.delivery
                ? 'Last attempt · ' + date(h.delivery.at)
                : 'No delivery attempts on this process yet.'
            }
          >
            <Badge variant='outline'>{h.mail}</Badge>
            {h.delivery && (
              <Badge variant={h.delivery.accepted ? 'default' : 'destructive'}>
                {h.delivery.accepted ? 'Accepted' : 'Failed'}
              </Badge>
            )}
          </Row>
          {h.diagnostics && (
            <>
              <Row title='API incidents' note='Since this server started · Latest 10 failures'>
                <Badge variant='outline'>{h.diagnostics.failures} failures</Badge>
                <Badge variant='outline'>{h.diagnostics.limited} rate limited</Badge>
              </Row>
              {h.diagnostics.recent.map((item) => (
                <Row
                  key={item.requestId}
                  title={<span className='wrap-anywhere'>{item.route}</span>}
                  note={
                    <span className='wrap-anywhere'>
                      {date(item.at)} · Request {item.requestId}
                    </span>
                  }
                >
                  <Badge variant='destructive'>{item.status}</Badge>
                  <code className='text-xs wrap-anywhere'>{item.code}</code>
                </Row>
              ))}
            </>
          )}
        </>
      )}
    </Report>
  );
}
type Audit = {
  _id: string;
  event: string;
  app: string;
  actor: string;
  target?: string;
  at: string;
  request?: string;
  status: number;
};
export function Activity() {
  return (
    <Report<Audit[]> path='activity' interval={60000}>
      {(list) => (
        <ListTable
          label='Activity'
          primary='Action'
          secondary='Account'
          state='Status'
          expand='Details'
          items={list.map(({ _id: id, event, actor, app, at, target, status, request }) => ({
            id,
            title: event,
            subtitle: app,
            info: actor,
            status: String(status),
            alert: status >= 400,
            at,
            search: [target, request].join(' '),
            details: (
              <div className='space-y-1'>
                <p>Account · {actor}</p>
                {target && <p>Target · {target}</p>}
                {request && <p>Request ID · {request}</p>}
              </div>
            )
          }))}
        />
      )}
    </Report>
  );
}
type Counts = { _id: string; views: number; visitors: number };
export function Analytics() {
  return (
    <Report<Counts[]> path='analytics' interval={60000}>
      {(list) => (
        <>
          <Row
            title={
              list.reduce((total, row) => total + row.views, 0).toLocaleString() + ' total views'
            }
            note='First views estimate visits per page per browser tab.'
          />
          {list.map(({ _id, views, visitors }) => (
            <Row
              key={_id}
              title={
                <a href={_id} className='hover:underline'>
                  {_id}
                </a>
              }
              note={visitors + ' first views'}
            >
              <Badge variant='secondary'>{views + ' views'}</Badge>
              <div className='h-1 w-full rounded bg-muted'>
                <div
                  className='h-full rounded bg-primary'
                  style={{ width: (100 * views) / list[0].views + '%' }}
                />
              </div>
            </Row>
          ))}
        </>
      )}
    </Report>
  );
}
type Letter = {
  replies?: {
    id: string;
    subject: string;
    message: string;
    by: string;
    at: string;
    sandbox: boolean;
  }[];
  _id: string;
  name: string;
  email: string;
  message: string;
  status: string;
  at: string;
};
export function Inbox() {
  const [recipient, setRecipient] = useState<Recipient>();
  const message = useSearchParams().get('message');
  const messageId = message && /^[a-f0-9]{24}$/.test(message) ? message : undefined;
  const change = useChange();
  return (
    <>
      {recipient && <Reply recipient={recipient} close={() => setRecipient(undefined)} />}
      <Report<Letter[]>
        path={messageId ? 'inbox?message=' + messageId : 'inbox'}
        interval={60000}
        showEmpty
      >
        {(rows) => (
          <>
            {message !== null && !rows.some(({ _id }) => _id === messageId) && (
              <p role='status' className='mb-4 text-muted-foreground'>
                This message is unavailable. It may have expired or been deleted.
              </p>
            )}
            <ListTable
              key={messageId}
              initialOpen={messageId}
              label='Inbox'
              primary='Sender'
              secondary='Message'
              state='Status'
              time='Received'
              expand='View'
              filters={['New', 'Read', 'Archived']}
              empty='No enquiries yet.'
              items={rows.map(({ _id, name, email, at, message, status, replies }) => ({
                id: _id,
                title: name,
                subtitle: email,
                at,
                info: message,
                status,
                details: (
                  <div className='space-y-4'>
                    <p className='whitespace-pre-wrap'>{message}</p>
                    {replies?.map((r) => (
                      <details className='rounded-md border p-3' key={r.id}>
                        <summary className='cursor-pointer font-medium'>
                          {r.sandbox ? 'Sandbox' : 'Replied'} · {date(r.at)} · {r.by}
                        </summary>
                        <p className='mt-3 font-medium'>{r.subject}</p>
                        <p className='mt-1 whitespace-pre-wrap'>{r.message}</p>
                      </details>
                    ))}
                    <div className='flex flex-wrap items-center gap-2'>
                      <Button
                        size='sm'
                        disabled={change.isPending}
                        onClick={() => setRecipient({ id: _id, email, message })}
                      >
                        Reply by email
                      </Button>
                      {['Read', 'New', 'Archived', 'Delete']
                        .filter((v) => v !== status)
                        .map((v) => (
                          <Button
                            variant='outline'
                            size='sm'
                            disabled={change.isPending}
                            key={v}
                            onClick={() => {
                              if (
                                v !== 'Delete' ||
                                window.confirm('Permanently delete this enquiry?')
                              )
                                change.mutate({ path: 'inbox', body: { id: _id, status: v } });
                            }}
                          >
                            {v === 'Delete' ? v : 'Mark ' + v.toLowerCase()}
                          </Button>
                        ))}
                    </div>
                  </div>
                )
              }))}
            />
          </>
        )}
      </Report>
    </>
  );
}
type SearchData = {
  rows: { path: string; title: string; description: string }[];
  checks: { link: string; result: string; canCheck: boolean }[];
  configured: boolean;
  maintenance: boolean;
  base: string;
};
function IndexCheck({ path, external = false }: { path: string; external?: boolean }) {
  const check = useChange<{ result: string }>();
  return (
    <>
      <Button
        size='sm'
        variant='outline'
        disabled={check.isPending}
        onClick={() =>
          check.mutate({
            path: external ? 'check' : 'inspect',
            body: external ? { link: path } : { path }
          })
        }
      >
        {external ? 'Check link' : 'Inspect URL'}
      </Button>
      {check.data?.result}
    </>
  );
}
export function Search() {
  return (
    <Report<SearchData> path='search'>
      {({ rows, checks, configured, maintenance, base }) => (
        <>
          <Row
            title={base}
            note={
              maintenance
                ? 'Maintenance is active. These are the normal page settings.'
                : configured
                  ? 'Inspect individual pages in Google’s index.'
                  : 'Connect Search Console on the server to see indexing status.'
            }
          >
            <a className='underline' href='/llms.txt' target='_blank' rel='noopener'>
              AI guide
            </a>
            <a className='underline' href='/sitemap.xml' target='_blank' rel='noopener'>
              Sitemap
            </a>
            <a className='underline' href='/feed.xml' target='_blank' rel='noopener'>
              RSS feed
            </a>
            <a className='underline' href='/robots.txt' target='_blank' rel='noopener'>
              Robots
            </a>
          </Row>
          {rows.map(({ path, title, description }) => (
            <Row
              key={path}
              title={
                <a href={path} target='_blank' rel='noopener' className='hover:underline'>
                  {title}
                </a>
              }
              note={description}
            >
              <span className='text-muted-foreground'>{path}</span>
              <Badge
                variant={
                  title.length > 60 || description.length > 160 || !description
                    ? 'destructive'
                    : 'secondary'
                }
              >
                {title.length} title · {description.length} description
              </Badge>
              {rows.some((r) => r.path !== path && r.title === title) && (
                <Badge variant='outline'>Duplicate title</Badge>
              )}
              {rows.some((row) => row.path !== path && row.description === description) && (
                <Badge variant='outline'>Duplicate description</Badge>
              )}
              {configured && <IndexCheck path={path} />}
            </Row>
          ))}
          <h3 className='pt-6 pb-3 font-semibold'>Links · verify unlisted hosts manually</h3>
          {checks.map(({ link, result, canCheck }) => (
            <Row
              key={link}
              title={
                <a href={link} target='_blank' rel='noreferrer' className='underline'>
                  {link}
                </a>
              }
            >
              <Badge variant={result === 'Check destination' ? 'destructive' : 'secondary'}>
                {result}
              </Badge>
              {canCheck && <IndexCheck path={link} external />}
            </Row>
          ))}
        </>
      )}
    </Report>
  );
}
