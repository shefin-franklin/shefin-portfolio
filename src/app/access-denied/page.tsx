import Link from 'next/link';
import { Showcase } from '@/components/showcase/showcase';
import styles from '@/components/showcase/showcase.module.css';
import { buttonVariants } from '@/components/ui/button';
export default function Denied() {
  return (
    <Showcase auth>
      <main className={styles.hero}>
        <h1>Admin access required</h1>
        <p>This account doesn’t have permission to manage the portfolio.</p>
        <div className={styles.actions}>
          <Link className={buttonVariants()} href='/auth/account'>
            My account
          </Link>
          <Link className={buttonVariants({ variant: 'outline' })} href='/auth/sign-in'>
            Sign in with another account
          </Link>
        </div>
      </main>
    </Showcase>
  );
}
