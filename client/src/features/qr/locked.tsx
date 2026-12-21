import type { ReactNode } from 'react';
import Link from 'next/link';
import { Icons } from '@/components/icons';
import { buttonVariants } from '@/components/ui/button';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose
} from '@/components/ui/dialog';
import s from './studio.module.css';

export const signInUrl = '/auth/sign-in?next=/qr';

// A locked control explains its purpose without changing the draft or mounting
// the real editor. Account checks on the API protect all online operations.
export function Locked({
  feature,
  login = signInUrl,
  description,
  className,
  children
}: {
  feature: string;
  login?: string;
  description: string;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <Dialog>
      <DialogTrigger
        type='button'
        className={className ?? s.lockedOption}
        aria-label={feature + ' · Sign in required'}
      >
        {children ?? feature}
        <Icons.lock aria-hidden size={16} className={s.padlock} />
      </DialogTrigger>
      <DialogContent className='sm:max-w-sm'>
        <Icons.lock aria-hidden size={22} />
        <DialogTitle>Sign in to use {feature}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
        <div className='flex flex-wrap gap-2'>
          <Link className={buttonVariants()} href={login}>
            Sign in <Icons.arrowRight />
          </Link>
          <DialogClose className={buttonVariants({ variant: 'outline' })}>Keep editing</DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function LockedAccess({ text }: { text: boolean }) {
  return (
    <div className={s.lockedAccess}>
      <h3>Security &amp; limits</h3>
      <div className={s.lockedOptions}>
        <Locked
          feature={text ? 'Text viewer' : 'Online link'}
          description={
            text
              ? 'Open your message on a copyable page instead of leaving the action up to the scanning app.'
              : 'Create an encrypted link you can pause, resume or revoke from My codes.'
          }
        />
        <Locked
          feature='Scan limit'
          description='Choose how many times your code can open. Previews and incorrect passwords do not use a scan.'
        />
        <Locked
          feature='Expiry'
          description='Choose a duration or a custom date and time. After it expires, your code stops opening.'
        />
        <Locked
          feature='Password'
          description='Protect your content with a separate password. Recipients can open it without a portfolio account.'
        />
      </div>
    </div>
  );
}
