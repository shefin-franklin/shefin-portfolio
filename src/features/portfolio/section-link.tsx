'use client';

import Link from 'next/link';
import { useEffect, type ReactNode } from 'react';

const sections = ['about', 'projects', 'education', 'contact'] as const;
type Section = (typeof sections)[number];

function reveal(section: Section) {
  const target = document.getElementById(section);
  if (!target) return false;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'start' });
  return true;
}

// Cross-page links and older bookmarks arrive before the homepage mounts.
// Consume only recognized section targets, preserving unrelated query parameters.
export function SectionArrival() {
  useEffect(() => {
    const url = new URL(window.location.href);
    const key = url.hash.slice(1) || url.searchParams.get('section');
    const section = sections.find((value) => value === key);
    if (!section || !reveal(section)) return;
    if (url.hash) url.hash = '';
    else url.searchParams.delete('section');
    window.history.replaceState(null, '', url.pathname + url.search);
  }, []);
  return null;
}

export function SectionLink({
  section,
  className,
  children
}: {
  section: Section;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={'/?section=' + section}
      className={className}
      scroll={false}
      onNavigate={(event) => {
        if (window.location.pathname === '/' && reveal(section)) event.preventDefault();
      }}
    >
      {children}
    </Link>
  );
}
