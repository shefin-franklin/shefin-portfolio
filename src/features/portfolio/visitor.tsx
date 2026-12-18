'use client';
import { fetchResponse, readJson, requestMessage, RequestError } from '@/lib/http';
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogHeader
} from '@/components/ui/dialog';
import { IconSend } from '@tabler/icons-react';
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
      void fetchResponse('/api/visit', {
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

const emptyDraft = { name: '', email: '', message: '' };
export function Contact() {
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  // Keep unfinished text when the dialog is dismissed, only for this page visit.
  const [draft, setDraft] = useState(emptyDraft);
  function field(name: keyof typeof emptyDraft) {
    return {
      name,
      value: draft[name],
      disabled: pending,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setDraft({ ...draft, [name]: event.target.value });
        setMessage('');
      }
    };
  }
  return (
    <Dialog
      onOpenChange={(open) => {
        if (open) setMessage('');
      }}
    >
      <DialogTrigger render={<Button variant='outline' size='sm' className='mt-2 w-fit' />}>
        <IconSend /> Send a message
      </DialogTrigger>
      <DialogContent className='max-h-[90dvh] overflow-y-auto p-5 sm:max-w-lg sm:p-6'>
        <DialogHeader>
          <DialogTitle className='text-xl'>Send a message</DialogTitle>
          <DialogDescription>
            Keep private account details out of your message. Enquiries are stored for up to 180
            days.
          </DialogDescription>
        </DialogHeader>
        <form
          className='grid gap-4 sm:grid-cols-2'
          onSubmit={async (event) => {
            event.preventDefault();
            if (pending) return;
            setPending(true);
            setMessage('');
            try {
              const response = await fetchResponse('/api/contact', {
                headers: { 'Content-Type': 'application/json' },
                credentials: 'omit',
                method: 'POST',
                body: JSON.stringify(draft)
              });
              if (!response.ok)
                throw await responseError(
                  response,
                  'Unable to send your message. Please try again.'
                );
              const result = await readJson<{ ok?: boolean }>(response);
              if (result?.ok !== true)
                throw new RequestError(
                  'Delivery could not be confirmed. Your message is still here.'
                );
              setDraft(emptyDraft);
              setMessage('Thanks, your message was received.');
            } catch (error) {
              setMessage(requestMessage(error, 'Unable to send your message. Please try again.'));
            } finally {
              setPending(false);
            }
          }}
        >
          <label className='grid min-w-0 gap-1.5 font-medium' htmlFor='contact-name'>
            Name
            <Input
              id='contact-name'
              {...field('name')}
              autoComplete='name'
              maxLength={80}
              required
            />
          </label>
          <label className='grid min-w-0 gap-1.5 font-medium' htmlFor='contact-email'>
            Email
            <Input
              id='contact-email'
              {...field('email')}
              type='email'
              autoComplete='email'
              required
            />
          </label>
          <label
            className='grid min-w-0 gap-1.5 font-medium sm:col-span-2'
            htmlFor='contact-message'
          >
            Message
            <Textarea
              className='min-h-32 resize-y'
              id='contact-message'
              {...field('message')}
              minLength={5}
              maxLength={3000}
              required
            />
          </label>
          <div className='flex flex-wrap items-center justify-end gap-3 sm:col-span-2'>
            <span className='text-muted-foreground flex-1 text-sm empty:hidden' role='status'>
              {message}
            </span>
            <Button type='submit' disabled={pending}>
              <IconSend />
              {pending ? 'Sending…' : 'Send message'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
