'use client';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import s from './collection.module.css';

export function ReaderTools() {
  const bar = useRef<HTMLDivElement>(null);
  const [large, setLarge] = useState(false);
  useEffect(() => {
    const line = bar.current;
    const article = line?.closest('[role=article]');
    if (!line || !article) return;
    const measure = () => {
      const rect = article.getBoundingClientRect();
      const length = rect.height - window.innerHeight + 64;
      line.style.transform =
        'scaleX(' + (length > 0 ? Math.min(1, Math.max(0, (64 - rect.top) / length)) : 0) + ')';
    };
    const observer = new ResizeObserver(measure);
    observer.observe(article);
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, []);
  return (
    <div className='mt-5 flex flex-wrap gap-2 print:hidden'>
      <div className={s.progress} ref={bar} aria-hidden />
      <Button
        size='sm'
        variant='outline'
        aria-pressed={large}
        data-large={large}
        onClick={() => setLarge(!large)}
      >
        Larger text
      </Button>
      <Button size='sm' variant='outline' onClick={() => window.print()}>
        Print / PDF
      </Button>
    </div>
  );
}
