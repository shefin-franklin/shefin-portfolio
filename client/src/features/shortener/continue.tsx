'use client';

import { useEffect, useState, useRef } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Icons } from '@/components/icons';

// Always go back through the versioned route. A link can be edited, paused
// or exhausted while the visitor is looking at the destination.
export function ContinueLink({ href, automatic }: { href: string; automatic: boolean }) {
  const [seconds, setSeconds] = useState(5);
  const [running, setRunning] = useState(automatic);
  const leaving = useRef(false);
  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(() => {
      if (document.hidden || leaving.current) {
        setRunning(false);
        return;
      }
      if (seconds > 1) setSeconds(seconds - 1);
      else {
        leaving.current = true;
        window.location.replace(href);
      }
    }, 1000);
    const pause = () => {
      if (document.hidden) setRunning(false);
    };
    document.addEventListener('visibilitychange', pause);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', pause);
    };
  }, [href, running, seconds]);
  return (
    <div className='grid gap-3'>
      {automatic && (
        <p role='status' className='text-sm'>
          {running
            ? 'Redirecting in ' + seconds + (seconds === 1 ? ' second…' : ' seconds…')
            : 'Automatic redirect paused.'}
        </p>
      )}
      <a
        href={href}
        rel='noreferrer nofollow ugc'
        className={buttonVariants({ size: 'lg' })}
        onClick={(event) => {
          if (leaving.current) event.preventDefault();
          else setRunning(false);
        }}
      >
        Continue <Icons.externalLink />
      </a>
      {automatic && (
        <Button variant='outline' onClick={() => setRunning(!running)}>
          {running ? (
            <>
              <Icons.pause />
              Pause redirect
            </>
          ) : (
            <>
              <Icons.play />
              Resume redirect
            </>
          )}
        </Button>
      )}
    </div>
  );
}
