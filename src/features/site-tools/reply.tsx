import { useState } from 'react';
import { IconSend } from '@tabler/icons-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useChange, useReport } from './shared';

export type Recipient = { id: string; email: string; message: string };
export function Reply({ recipient, close }: { recipient: Recipient; close: () => void }) {
  const mode = useReport<{ mail: 'Live' | 'Sandbox' | 'Unconfigured' }>('health');
  const send = useChange<{ sandbox: boolean }>();
  const [replyId] = useState(() => crypto.randomUUID());
  const [subject, setSubject] = useState('Re: Your portfolio enquiry');
  const [message, setMessage] = useState('');
  const sandbox = mode.data?.mail === 'Sandbox';
  const ready = !mode.error && (sandbox || mode.data?.mail === 'Live');
  function dismiss() {
    if (!send.isPending && (!message.trim() || window.confirm('Discard your unsent reply?')))
      close();
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) dismiss();
      }}
    >
      <DialogContent
        className='max-h-[90dvh] overflow-y-auto sm:max-w-xl'
        showCloseButton={!send.isPending}
      >
        <DialogHeader>
          <DialogTitle>Reply by email</DialogTitle>
          <DialogDescription className='wrap-anywhere'>To {recipient.email}</DialogDescription>
        </DialogHeader>
        <blockquote className='max-h-28 overflow-y-auto rounded-md bg-muted p-3 whitespace-pre-wrap wrap-anywhere'>
          {recipient.message}
        </blockquote>
        <form
          className='grid gap-4'
          onSubmit={(e) => {
            e.preventDefault();
            if (!ready || send.isPending || !subject.trim() || !message.trim()) return;
            send.mutate(
              {
                path: 'inbox/reply',
                body: { id: recipient.id, subject, message, replyId, sandbox }
              },
              {
                onSuccess: (result) => {
                  toast.success(
                    result.sandbox
                      ? 'Sent to Mailtrap sandbox only.'
                      : 'Reply accepted for delivery.'
                  );
                  close();
                }
              }
            );
          }}
        >
          <label className='grid gap-2 font-medium' htmlFor='reply-subject'>
            Subject
            <Input
              id='reply-subject'
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
              maxLength={150}
              disabled={send.isPending}
            />
          </label>
          <label className='grid gap-2 font-medium' htmlFor='reply-message'>
            Reply
            <Textarea
              id='reply-message'
              className='min-h-36'
              placeholder='Write your reply…'
              required
              value={message}
              maxLength={4000}
              onChange={(e) => setMessage(e.target.value)}
              disabled={send.isPending}
            />
          </label>
          {sandbox && <p role='status'>Sandbox mode. This message will only go to Mailtrap.</p>}
          {!ready && (
            <p role='status'>
              {mode.error?.message ??
                (mode.isPending
                  ? 'Checking delivery settings…'
                  : 'Configure Mailtrap on the API server to send replies.')}
            </p>
          )}
          {send.error && (
            <p role='alert' className='text-destructive'>
              {send.error.message}
            </p>
          )}
          <div className='flex flex-wrap justify-end gap-2'>
            <Button type='button' variant='outline' disabled={send.isPending} onClick={dismiss}>
              Cancel
            </Button>
            <Button
              type='submit'
              disabled={!ready || send.isPending || !subject.trim() || !message.trim()}
            >
              <IconSend />
              {send.isPending ? 'Sending…' : sandbox ? 'Send to sandbox' : 'Send reply'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
