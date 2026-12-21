import Link from 'next/link';
import type { ReactNode } from 'react';
import { Showcase } from './showcase';
import styles from './legal.module.css';

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Showcase auth>
      <main className={styles.document}>
        <h1>{title}</h1>
        {children}
        <div className={styles.links}>
          <Link href='/privacy-policy'>Privacy Policy</Link>
          <Link href='/terms-of-service'>Terms of Service</Link>
          <Link href='/privacy-policy#account-deletion'>Delete account</Link>
          <Link href='/auth/sign-in'>Sign in</Link>
        </div>
      </main>
    </Showcase>
  );
}
