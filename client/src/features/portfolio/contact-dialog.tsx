'use client';
import { fetchResponse, readJson, requestMessage, RequestError } from '@/lib/http';
import { useRef, useState, type RefObject } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogHeader
} from '@/components/ui/dialog';
import { Icons } from '@/components/icons';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { responseError } from '@/lib/api-client';

const emptyDraft = { name: '', email: '', message: '' };
/** Local drafts survive live profile updates. Send only an explicit form submission. */
export function ContactDialog({
  open,
  onOpenChange,
  trigger
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: RefObject<HTMLButtonElement | null>;
}) {
  const [message, setMessage] = useState('');
  const submitting = useRef(false);
  const [pending, setPending] = useState(false);
  // Keep unfinished text when the dialog is dismissed, only for this page visit.
  const [draft, setDraft] = useState(emptyDraft);
  // Reuse disabled state and error clearing for all three inputs.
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
      open={open}
      onOpenChange={(next) => {
        if (!next) setMessage('');
        onOpenChange(next);
      }}
    >
      <DialogContent
        finalFocus={trigger}
        className='max-h-[90dvh] overflow-y-auto p-5 sm:max-w-lg sm:p-6'
      >
        <DialogHeader>
          <DialogTitle className='text-xl'>Send a message</DialogTitle>
          <DialogDescription>
            Keep private account details out of your message. Enquiries are stored for up to 180
            days.
          </DialogDescription>
        </DialogHeader>
        <form
          className='grid gap-4 sm:grid-cols-2'
          data-sentry-block
          onSubmit={async (event) => {
            event.preventDefault();
            if (submitting.current) return;
            if (!draft.name.trim() || draft.message.trim().length < 5) {
              setMessage('Enter your name and a message of at least five characters.');
              return;
            }
            submitting.current = true;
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
              submitting.current = false;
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
              maxLength={254}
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
              <Icons.send />
              {pending ? 'Sending…' : 'Send message'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
