import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Icons } from '@/components/icons';
import { fetchResponse, readJson } from '@/lib/http';
import { portfolioAnswer, type Directory, type Search } from './portfolio';
import s from './support.module.css';

type Snapshot = { revision: number; data?: Directory };

// Only fetch the existing public discovery index. A question never becomes a
// network request or query string, even for searches with no local matches.
export function useDirectory(open: boolean, revision: number) {
  const [snapshot, setSnapshot] = useState<Snapshot>();
  useEffect(() => {
    if (!open) return;
    const request = new AbortController();
    async function load() {
      try {
        const response = await fetchResponse(
          '/api/portfolio?view=discovery',
          {
            cache: 'no-store',
            credentials: 'omit',
            signal: request.signal
          },
          5000
        );
        if (!response.ok) throw Error();
        const data = await readJson<Directory>(response);
        if (
          !Array.isArray(data?.profile?.links) ||
          !Array.isArray(data.projects) ||
          !Array.isArray(data.posts)
        )
          throw Error();
        if (!request.signal.aborted) setSnapshot({ revision, data });
      } catch {
        if (!request.signal.aborted) setSnapshot({ revision });
      }
    }
    void load();
    return () => request.abort();
  }, [open, revision]);
  const current = snapshot?.revision === revision ? snapshot : undefined;
  return { data: current?.data, loading: !current };
}

export function PortfolioReply({
  directory,
  search,
  close,
  more
}: {
  directory: ReturnType<typeof useDirectory>;
  search: Search;
  close: () => void;
  more?: (next: Search) => void;
}) {
  const answer = useMemo(
    () => directory.data && portfolioAnswer(directory.data, search),
    [directory.data, search]
  );
  if (!answer)
    return (
      <div className={s.reply} role='status'>
        {directory.loading ? (
          'Looking up the portfolio…'
        ) : (
          <>
            I couldn’t load the latest portfolio. Reopen chat to retry or{' '}
            <Link href='/' onClick={close}>
              visit the homepage
            </Link>
          </>
        )}
      </div>
    );

  const next = answer.more;
  return (
    <div className={s.reply}>
      <p>{answer.text}</p>
      {answer.resources?.map((item) =>
        item.path.startsWith('https://') ? (
          <a key={item.path} href={item.path} target='_blank' rel='noopener noreferrer'>
            {item.title}
            <Icons.externalLink size={15} aria-hidden />
          </a>
        ) : (
          <Link
            className={s.resource}
            key={item.path}
            href={item.path}
            prefetch={false}
            onClick={close}
          >
            <span>
              {item.title}
              {item.summary && <small>{item.summary}</small>}
            </span>
            <Icons.arrowRight size={16} aria-hidden />
          </Link>
        )
      )}
      {next && more && (
        <button
          type='button'
          className='mt-3 text-sm font-medium underline underline-offset-4'
          onClick={() => more(next)}
        >
          Show more
        </button>
      )}
    </div>
  );
}
