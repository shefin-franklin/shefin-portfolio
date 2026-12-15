'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { responseError } from '@/lib/api-client';

export function Visit() {
  const path = usePathname();
  const last = useRef('');
  useEffect(() => {
    if (
      path === last.current ||
      navigator.doNotTrack === '1' ||
      ('globalPrivacyControl' in navigator && navigator.globalPrivacyControl)
    )
      return;
    last.current = path;
    try {
      const key = 'viewed:' + path;
      const first = !sessionStorage.getItem(key);
      sessionStorage.setItem(key, '1');
      void fetch('/api/visit', {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path, first })
      }).catch(() => {});
    } catch {
      /* Skip measurement when storage is disabled. */
    }
  }, [path]);
  return null;
}

export function Contact() {
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  return (
    <details className='mt-4 text-sm'>
      <summary className='cursor-pointer font-medium'>Send a message</summary>
      <form
        className='mt-4 grid gap-3'
        onSubmit={async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          setPending(true);
          setMessage('');
          try {
            const response = await fetch('/api/contact', {
              headers: { 'Content-Type': 'application/json' },
              credentials: 'omit',
              method: 'POST',
              body: JSON.stringify(Object.fromEntries(new FormData(form)))
            });
            if (!response.ok)
              throw await responseError(response, 'Unable to send your message. Please try again.');
            form.reset();
            setMessage('Thanks, your message was received.');
          } catch (error) {
            setMessage(error instanceof Error ? error.message : 'Please try again.');
          } finally {
            setPending(false);
          }
        }}
      >
        <label htmlFor='contact-name'>
          Name
          <Input id='contact-name' name='name' autoComplete='name' maxLength={80} required />
        </label>
        <label htmlFor='contact-email'>
          Email
          <Input id='contact-email' name='email' type='email' autoComplete='email' required />
        </label>
        <label htmlFor='contact-message'>
          Message
          <Textarea id='contact-message' name='message' minLength={5} maxLength={3000} required />
        </label>
        <small>
          Keep private account details out of your message. Enquiries are stored for up to 180 days.
        </small>
        <Button type='submit' className='w-fit' disabled={pending}>
          {pending ? 'Sending…' : 'Send message'}
        </Button>
        <span role='status'>{message}</span>
      </form>
    </details>
  );
}
