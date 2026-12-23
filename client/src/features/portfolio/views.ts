import dynamic from 'next/dynamic';
import type { SyntheticEvent } from 'react';

// Keep the home contact form, list filters and detail actions in separate
// client bundles. Each active view still renders to HTML on the server.
const loadHome = () => import('./home').then((module) => module.Home);
export const Home = dynamic(loadHome);
const loadBrowse = () => import('./browser').then((module) => module.Browse);
export const Browse = dynamic(loadBrowse);
const loadDetail = () => import('./detail').then((module) => module.Detail);
export const Detail = dynamic(loadDetail);

// Fetch only renderer code on intent. Content and visibility must be checked
// at navigation time, including after a withdrawal or maintenance change.
export function warm({ currentTarget }: SyntheticEvent<HTMLAnchorElement>) {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  const path = currentTarget.pathname;
  if (connection?.saveData || !navigator.onLine || path === location.pathname) return;
  if (path === '/') void loadHome().catch(() => {});
  else if (path === '/projects' || path === '/blog') void loadBrowse().catch(() => {});
  else void loadDetail().catch(() => {});
}
